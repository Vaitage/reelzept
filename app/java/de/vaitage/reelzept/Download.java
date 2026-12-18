package de.vaitage.reelzept;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.Locale;

/** Lädt eine Datei mit Fortschritt und macht nach einem Abriss an derselben Stelle weiter. */
final class Download {
    interface Listener {
        /** Wirft eine IOException("abgebrochen"), wenn nicht weitergeladen werden soll. */
        void progress(long got, long total) throws IOException;

        void retry(int attempt, int of) throws IOException;
    }

    static final int TRIES = 6;
    static int wait = 15000;
    static long pause = 2000;

    static void get(String url, File to, long size, Listener l) throws IOException {
        to.delete();
        long got = 0;
        IOException last = null;
        for (int t = 1; t <= TRIES; t++) {
            if (t > 1) {
                l.retry(t, TRIES);
                try { Thread.sleep(pause); } catch (InterruptedException e) { throw new IOException("abgebrochen"); }
            }
            HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
            try {
                c.setConnectTimeout(wait);
                c.setReadTimeout(wait);
                c.setUseCaches(false);
                c.setRequestProperty("Accept-Encoding", "identity"); // sonst stimmt die Größe nicht
                if (got > 0) c.setRequestProperty("Range", "bytes=" + got + "-");
                int code = c.getResponseCode();
                if (code == 416) { got = 0; to.delete(); last = new IOException("offline"); continue; }
                if (code >= 500) { last = new IOException("GitHub antwortet gerade nicht (Fehler " + code + ")."); continue; }
                if (code != 200 && code != 206) throw new Fatal("GitHub antwortet gerade nicht (Fehler " + code + ").");
                if (code == 200) got = 0; // Server fängt von vorn an
                long total = size > 0 ? size : c.getContentLength() > 0 ? got + c.getContentLength() : 0;
                step(l, got, total);
                InputStream in = c.getInputStream();
                FileOutputStream o = new FileOutputStream(to, got > 0);
                try {
                    byte[] b = new byte[8192];
                    int n;
                    long told = 0;
                    while ((n = in.read(b)) > 0) {
                        o.write(b, 0, n);
                        got += n;
                        long now = System.currentTimeMillis();
                        if (now - told > 120) { told = now; step(l, got, total); }
                    }
                } finally { o.close(); in.close(); }
                step(l, got, total);
                if (total > 0 && got < total) { last = new IOException("offline"); continue; }
                return;
            } catch (Fatal e) {
                throw new IOException(e.getMessage());
            } catch (IOException e) {
                last = e instanceof java.net.SocketTimeoutException ? new IOException("timeout") : new IOException("offline");
            } finally {
                c.disconnect();
            }
        }
        throw last;
    }

    private static void step(Listener l, long got, long total) throws Fatal {
        try { l.progress(got, total); } catch (IOException e) { throw new Fatal(e.getMessage()); }
    }

    private static final class Fatal extends IOException {
        Fatal(String m) { super(m); }
    }

    static String sha256(File f) throws Exception {
        MessageDigest d = MessageDigest.getInstance("SHA-256");
        InputStream in = new FileInputStream(f);
        try {
            byte[] b = new byte[65536];
            int n;
            while ((n = in.read(b)) > 0) d.update(b, 0, n);
        } finally { in.close(); }
        StringBuilder hex = new StringBuilder();
        for (byte b : d.digest()) hex.append(String.format(Locale.ROOT, "%02x", b & 0xff));
        return hex.toString();
    }

    private Download() { }
}
