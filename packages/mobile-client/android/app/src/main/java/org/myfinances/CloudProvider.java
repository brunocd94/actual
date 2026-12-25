package org.myfinances;

import android.content.Context;

/**
 * A cloud the background backup can send to. The app chooses it when it hands
 * over the copy; the times and retries are the same for all of them.
 */
interface CloudProvider {
    /** The app shows its own text for this error. */
    String AUTHORIZATION_REQUIRED = "authorization-required";

    /** Replaces the content of the app's backup file, without showing anything. */
    void replace(Context context, String account, String fileId, byte[] data) throws Exception;

    static CloudProvider named(String name) {
        if (GoogleDriveProvider.NAME.equals(name)) {
            return new GoogleDriveProvider();
        }
        if (OneDriveProvider.NAME.equals(name)) {
            return new OneDriveProvider();
        }
        throw new IllegalArgumentException("Unknown backup provider: " + name);
    }
}
