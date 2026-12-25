package org.myfinances;

import java.io.UnsupportedEncodingException;
import java.net.URLEncoder;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.util.Map;

/** The text pieces of an OAuth sign-in with PKCE, free of Android classes. */
final class OAuthCodes {

    private static final String ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

    private OAuthCodes() {}

    static String random() {
        SecureRandom random = new SecureRandom();
        StringBuilder text = new StringBuilder();
        for (int index = 0; index < 64; index++) {
            text.append(ALPHABET.charAt(random.nextInt(ALPHABET.length())));
        }
        return text.toString();
    }

    /** The S256 code challenge: the hash of the verifier in unpadded base64url. */
    static String challenge(String verifier) {
        byte[] hash;
        try {
            hash = MessageDigest.getInstance("SHA-256").digest(verifier.getBytes("US-ASCII"));
        } catch (NoSuchAlgorithmException | UnsupportedEncodingException error) {
            throw new IllegalStateException(error);
        }
        // java.util.Base64 needs a newer Android than the app supports.
        StringBuilder text = new StringBuilder();
        int bits = 0;
        int count = 0;
        for (byte value : hash) {
            bits = (bits << 8) | (value & 0xff);
            count += 8;
            while (count >= 6) {
                count -= 6;
                text.append(ALPHABET.charAt((bits >> count) & 0x3f));
            }
        }
        if (count > 0) {
            text.append(ALPHABET.charAt((bits << (6 - count)) & 0x3f));
        }
        return text.toString();
    }

    static String form(Map<String, String> fields) {
        StringBuilder text = new StringBuilder();
        try {
            for (Map.Entry<String, String> field : fields.entrySet()) {
                if (text.length() > 0) {
                    text.append('&');
                }
                text
                    .append(URLEncoder.encode(field.getKey(), "UTF-8"))
                    .append('=')
                    .append(URLEncoder.encode(field.getValue(), "UTF-8"));
            }
        } catch (UnsupportedEncodingException error) {
            throw new IllegalStateException(error);
        }
        return text.toString();
    }
}
