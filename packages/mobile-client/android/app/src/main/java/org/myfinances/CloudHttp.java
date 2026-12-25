package org.myfinances;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import org.json.JSONException;
import org.json.JSONObject;

/** The few requests the cloud providers make. */
final class CloudHttp {

    private static final int TIMEOUT_MILLIS = 60_000;

    private CloudHttp() {}

    /** A token of null sends no authorization, as upload URLs require. */
    static HttpURLConnection open(String token, String url, String method) throws IOException {
        HttpURLConnection connection = (HttpURLConnection) new URL(url).openConnection();
        connection.setRequestMethod(method);
        connection.setConnectTimeout(TIMEOUT_MILLIS);
        connection.setReadTimeout(TIMEOUT_MILLIS);
        if (token != null) {
            connection.setRequestProperty("Authorization", "Bearer " + token);
        }
        return connection;
    }

    static void send(HttpURLConnection connection, String contentType, byte[] body) throws IOException {
        connection.setRequestProperty("Content-Type", contentType);
        connection.setDoOutput(true);
        connection.setFixedLengthStreamingMode(body.length);
        try (OutputStream output = connection.getOutputStream()) {
            output.write(body);
        }
    }

    static void assertOk(HttpURLConnection connection, String action) throws IOException {
        int status = connection.getResponseCode();
        if (status < 200 || status >= 300) {
            throw new IOException(action + " failed (" + status + ").");
        }
    }

    static JSONObject readJson(InputStream input) throws IOException, JSONException {
        try (InputStream body = input) {
            ByteArrayOutputStream output = new ByteArrayOutputStream();
            byte[] buffer = new byte[4096];
            for (int length = body.read(buffer); length != -1; length = body.read(buffer)) {
                output.write(buffer, 0, length);
            }
            return new JSONObject(new String(output.toByteArray(), StandardCharsets.UTF_8));
        }
    }
}
