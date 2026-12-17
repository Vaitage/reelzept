package de.vaitage.reelzept;

import android.media.MediaCodec;
import android.media.MediaExtractor;
import android.media.MediaFormat;
import android.media.MediaMuxer;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.ByteBuffer;
import java.util.List;

/** Holt das Video eines Beitrags vorübergehend in den Zwischenspeicher. */
final class Video {
    static final long MAX = 120L << 20;

    static final class Result {
        File file;
        String mime;
    }

    static void clear(File dir) {
        File[] old = dir.listFiles();
        if (old != null) for (File f : old) f.delete();
    }

    static void copy(InputStream in, File to) throws IOException {
        FileOutputStream o = new FileOutputStream(to);
        try {
            byte[] b = new byte[65536];
            long sum = 0;
            int n;
            while ((n = in.read(b)) > 0) {
                o.write(b, 0, n);
                if ((sum += n) > MAX) throw new IOException("Das Video ist zu groß.");
            }
        } finally { o.close(); in.close(); }
    }

    private static boolean allowed(String url) {
        try {
            URL u = new URL(url);
            return "https".equals(u.getProtocol()) && u.getHost().matches("(?:.+\\.)?(?:fbcdn\\.net|cdninstagram\\.com|facebook\\.com|instagram\\.com)");
        } catch (Exception e) { return false; }
    }

    /** Bit 1 = Bild, Bit 2 = Ton */
    private static int tracks(File f) {
        MediaExtractor x = new MediaExtractor();
        int r = 0;
        try {
            x.setDataSource(f.getPath());
            for (int i = 0; i < x.getTrackCount(); i++) {
                String m = x.getTrackFormat(i).getString(MediaFormat.KEY_MIME);
                if (m != null && m.startsWith("video/")) r |= 1;
                if (m != null && m.startsWith("audio/")) r |= 2;
            }
        } catch (Exception e) { r = 0; } finally { x.release(); }
        return r;
    }

    static Result load(List<String> urls, String agent, File dir) throws IOException {
        dir.mkdirs();
        clear(dir);
        File picture = null, sound = null;
        int n = 0;
        String trouble = null;
        for (String url : urls) {
            if (!allowed(url) || n >= 5) continue;
            File f = new File(dir, "v" + n++ + ".mp4");
            try {
                HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
                try {
                    c.setConnectTimeout(15000);
                    c.setReadTimeout(30000);
                    c.setRequestProperty("User-Agent", agent);
                    int code = c.getResponseCode();
                    if (code != 200) { trouble = "Fehler " + code; continue; }
                    copy(c.getInputStream(), f);
                } finally { c.disconnect(); }
            } catch (IOException e) { trouble = e.getMessage(); continue; }
            int t = tracks(f);
            if (t == 3) return result(f, "video/mp4");
            if (t == 1 && picture == null) picture = f;
            if (t == 2 && sound == null) sound = f;
            if (picture != null && sound != null) break;
        }
        if (picture != null && sound != null) {
            File both = new File(dir, "beides.mp4");
            try { join(picture, sound, both); return result(both, "video/mp4"); } catch (Exception e) { return result(sound, "audio/mp4"); }
        }
        if (sound != null) return result(sound, "audio/mp4");
        if (picture != null) return result(picture, "video/mp4"); // evtl. Untertitel im Bild
        throw new IOException("novideo" + (trouble == null ? "" : " (" + trouble + ")"));
    }

    static Result result(File f, String mime) {
        Result r = new Result();
        r.file = f;
        r.mime = mime;
        return r;
    }

    private static void join(File picture, File sound, File out) throws IOException {
        MediaMuxer m = new MediaMuxer(out.getPath(), MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4);
        MediaExtractor[] x = {new MediaExtractor(), new MediaExtractor()};
        try {
            String[] path = {picture.getPath(), sound.getPath()}, kind = {"video/", "audio/"};
            int[] to = new int[2];
            for (int i = 0; i < 2; i++) {
                x[i].setDataSource(path[i]);
                for (int k = 0; k < x[i].getTrackCount(); k++) if (x[i].getTrackFormat(k).getString(MediaFormat.KEY_MIME).startsWith(kind[i])) {
                    x[i].selectTrack(k);
                    to[i] = m.addTrack(x[i].getTrackFormat(k));
                    break;
                }
            }
            m.start();
            ByteBuffer b = ByteBuffer.allocate(4 << 20);
            MediaCodec.BufferInfo info = new MediaCodec.BufferInfo();
            for (int i = 0; i < 2; i++) {
                int size;
                while ((size = x[i].readSampleData(b, 0)) >= 0) {
                    info.set(0, size, x[i].getSampleTime(), (x[i].getSampleFlags() & MediaExtractor.SAMPLE_FLAG_SYNC) != 0 ? MediaCodec.BUFFER_FLAG_KEY_FRAME : 0);
                    m.writeSampleData(to[i], b, info);
                    x[i].advance();
                }
            }
            m.stop();
        } finally {
            x[0].release();
            x[1].release();
            try { m.release(); } catch (IllegalStateException e) { /* schon beendet */ }
        }
    }

    private Video() { }
}
