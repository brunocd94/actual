package org.myfinances;

import android.content.Context;
import android.content.SharedPreferences;
import android.util.Log;
import androidx.annotation.NonNull;
import androidx.work.Constraints;
import androidx.work.Data;
import androidx.work.ExistingWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.OneTimeWorkRequest;
import androidx.work.WorkManager;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.TimeZone;
import java.util.concurrent.TimeUnit;

/**
 * Sends the waiting copy to the chosen cloud at the backup times, with the app
 * closed or not. A failure is tried once more 30 minutes later.
 */
public class CloudBackupWorker extends Worker {

    private static final String WORK_NAME = "cloud-backup";
    private static final String IS_RETRY = "isRetry";
    private static final long RETRY_MINUTES = 30;

    public CloudBackupWorker(@NonNull Context context, @NonNull WorkerParameters parameters) {
        super(context, parameters);
    }

    /** Starts the cycle, unless it is already running. */
    static void schedule(Context context) {
        enqueue(context, ExistingWorkPolicy.KEEP, millisToNextTime(), false);
    }

    static void cancel(Context context) {
        WorkManager.getInstance(context).cancelUniqueWork(WORK_NAME);
    }

    private static long millisToNextTime() {
        long now = System.currentTimeMillis();
        return BackupTimes.next(now, TimeZone.getDefault()) - now;
    }

    private static void enqueue(Context context, ExistingWorkPolicy policy, long delayMillis, boolean isRetry) {
        OneTimeWorkRequest request = new OneTimeWorkRequest.Builder(CloudBackupWorker.class)
            .setInitialDelay(delayMillis, TimeUnit.MILLISECONDS)
            .setConstraints(new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
            .setInputData(new Data.Builder().putBoolean(IS_RETRY, isRetry).build())
            .build();
        WorkManager.getInstance(context).enqueueUniqueWork(WORK_NAME, policy, request);
    }

    @NonNull
    @Override
    public Result doWork() {
        Context context = getApplicationContext();
        SharedPreferences preferences = CloudBackupStore.preferences(context);
        boolean isSuccess = true;
        try {
            sendWaitingCopy(context, preferences);
        } catch (Exception error) {
            if (error instanceof InterruptedException) {
                Thread.currentThread().interrupt();
            }
            Log.w("CloudBackup", "Background backup failed", error);
            isSuccess = false;
            if (!isStopped()) {
                preferences.edit().putString(CloudBackupStore.ERROR, String.valueOf(error.getMessage())).apply();
            }
        }

        // Stopped means cancelled: the account was disconnected or a restore began.
        if (!isStopped()) {
            boolean shouldRetry = !isSuccess && !getInputData().getBoolean(IS_RETRY, false);
            long delay = shouldRetry ? TimeUnit.MINUTES.toMillis(RETRY_MINUTES) : millisToNextTime();
            enqueue(context, ExistingWorkPolicy.APPEND_OR_REPLACE, delay, shouldRetry);
        }
        // Retries are scheduled above, not by WorkManager.
        return Result.success();
    }

    private void sendWaitingCopy(Context context, SharedPreferences preferences) throws Exception {
        String provider = preferences.getString(CloudBackupStore.PROVIDER, null);
        String account = preferences.getString(CloudBackupStore.ACCOUNT, null);
        String fileId = preferences.getString(CloudBackupStore.FILE_ID, null);
        String hash = preferences.getString(CloudBackupStore.HASH, null);
        File archive = CloudBackupStore.archive(context);
        if (
            provider == null ||
            account == null ||
            fileId == null ||
            hash == null ||
            !archive.exists() ||
            hash.equals(preferences.getString(CloudBackupStore.UPLOADED_HASH, null))
        ) {
            return;
        }

        CloudProvider.named(provider).replace(context, account, fileId, read(archive));
        if (!isStopped()) {
            preferences
                .edit()
                .putString(CloudBackupStore.UPLOADED_HASH, hash)
                .putLong(CloudBackupStore.UPLOADED_AT, System.currentTimeMillis())
                .remove(CloudBackupStore.ERROR)
                .apply();
        }
    }

    private static byte[] read(File file) throws IOException {
        try (InputStream input = new FileInputStream(file)) {
            ByteArrayOutputStream output = new ByteArrayOutputStream();
            byte[] buffer = new byte[64 * 1024];
            for (int length = input.read(buffer); length != -1; length = input.read(buffer)) {
                output.write(buffer, 0, length);
            }
            return output.toByteArray();
        }
    }
}
