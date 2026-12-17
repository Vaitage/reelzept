package de.vaitage.reelzept;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.SocketTimeoutException;
import java.net.URL;
import java.util.Map;

/** Kleine HTTP-Hilfe. Fehlertexte "offline" und "timeout" übersetzt die Oberfläche. */
final class Http {
    static final class Reply {
        int code;
        byte[] body;
        String text() throws IOException { return new String(body, "UTF-8"); }
    }

    static Reply send(String method, String url, Map<String, String> headers, String type, byte[] data, int maxBytes) throws IOException {
        return send(method, url, headers, type, data, maxBytes, 30000);
    }

    static Reply send(String method, String url, Map<String, String> headers, String type, byte[] data, int maxBytes, int wait) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        try {
            c.setConnectTimeout(15000);
            c.setReadTimeout(wait);
            c.setRequestMethod(method);
            c.setUseCaches(false);
            if (headers != null) for (Map.Entry<String, String> h : headers.entrySet()) c.setRequestProperty(h.getKey(), h.getValue());
            if (data != null) {
                c.setDoOutput(true);
                c.setRequestProperty("Content-Type", type);
                c.setFixedLengthStreamingMode(data.length);
                OutputStream o = c.getOutputStream();
                try { o.write(data); } finally { o.close(); }
            }
            Reply r = new Reply();
            r.code = c.getResponseCode();
            InputStream in = r.code >= 400 ? c.getErrorStream() : c.getInputStream();
            r.body = in == null ? new byte[0] : read(in, maxBytes);
            return r;
        } catch (SocketTimeoutException e) {
            throw new IOException("timeout");
        } catch (java.net.UnknownHostException e) {
            throw new IOException("offline");
        } catch (java.net.ConnectException e) {
            throw new IOException("offline");
        } finally {
            c.disconnect();
        }
    }

    static byte[] read(InputStream in, int max) throws IOException {
        try {
            ByteArrayOutputStream o = new ByteArrayOutputStream();
            byte[] b = new byte[16384];
            int n;
            while ((n = in.read(b)) > 0) {
                o.write(b, 0, n);
                if (o.size() > max) throw new IOException("Die Datei ist zu groß.");
            }
            return o.toByteArray();
        } finally {
            in.close();
        }
    }

    private Http() { }
}
