package com.wolfcodes.fullstackmarketer;

import android.content.ContentValues;
import android.content.Intent;
import android.database.Cursor;
import android.content.ClipData;
import android.media.MediaMetadataRetriever;
import android.media.MediaExtractor;
import android.media.MediaFormat;
import android.media.MediaCodec;
import android.media.MediaMuxer;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;

import androidx.media3.common.MediaItem;
import androidx.media3.common.MimeTypes;
import androidx.media3.common.util.UnstableApi;
import androidx.media3.transformer.EditedMediaItem;
import androidx.media3.transformer.ExportException;
import androidx.media3.transformer.ExportResult;
import androidx.media3.transformer.Transformer;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.io.RandomAccessFile;
import java.nio.ByteBuffer;
import java.util.Arrays;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicBoolean;

@UnstableApi
@CapacitorPlugin(name = "WolfMediaSaver")
public class WolfMediaSaverPlugin extends Plugin {
    private static final int MAX_CHUNK_BASE64 = 512 * 1024;
    /* صورة واحدة في كل نداء: الويب بيقسّم الصور ويستنى بينهم، فمفيش حمولة كبيرة على الجسر ولا بلوك للواجهة */
    private static final int MAX_IMAGE_BASE64 = 8 * 1024 * 1024;
    private final ConcurrentHashMap<String, SaveSession> sessions = new ConcurrentHashMap<>();

    private static final class SaveSession {
        final Uri uri;
        final OutputStream stream;
        final String displayName;
        final String sourceMimeType;
        final long expectedDurationMs;
        long bytesWritten;
        SaveSession(Uri uri, OutputStream stream, String displayName, String sourceMimeType, long expectedDurationMs) {
            this.uri = uri; this.stream = stream; this.displayName = displayName;
            this.sourceMimeType = sourceMimeType; this.expectedDurationMs = expectedDurationMs;
            this.bytesWritten = 0L;
        }
    }

    @PluginMethod
    public void beginSave(PluginCall call) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            call.reject("MediaStore RELATIVE_PATH requires Android 10 or newer");
            return;
        }
        String requestedName = call.getString("fileName", "affiliate-video.mp4");
        String sourceMimeType = call.getString("mimeType", "video/webm");
        long expectedDurationMs = call.getData().optLong("expectedDurationMs", 0L);
        if (!"video/mp4".equals(sourceMimeType) && !"video/webm".equals(sourceMimeType)) {
            call.reject("Only MP4 and WebM source recordings can be normalized");
            return;
        }
        if (expectedDurationMs < 1000L || expectedDurationMs > 600000L) {
            call.reject("A valid expected video duration between one second and ten minutes is required");
            return;
        }

        String baseName = requestedName == null
                ? "affiliate-video"
                : requestedName.replaceAll("[^A-Za-z0-9._-]", "_");
        baseName = baseName.replaceAll("\\.(mp4|webm)$", "");
        if (baseName.isEmpty()) baseName = "affiliate-video";
        String finalName = baseName + ".mp4";
        String sourceExtension = "video/mp4".equals(sourceMimeType) ? ".mp4" : ".webm";
        String workingName = ".wolf-processing-" + UUID.randomUUID() + sourceExtension;

        Uri itemUri = null;
        try {
            ContentValues values = new ContentValues();
            values.put(MediaStore.MediaColumns.DISPLAY_NAME, workingName);
            values.put(MediaStore.MediaColumns.DATE_ADDED, System.currentTimeMillis() / 1000L);
            values.put(MediaStore.MediaColumns.DATE_MODIFIED, System.currentTimeMillis() / 1000L);
            values.put(MediaStore.MediaColumns.MIME_TYPE, sourceMimeType);
            values.put(MediaStore.MediaColumns.RELATIVE_PATH,
                    Environment.DIRECTORY_MOVIES + "/AffiliateMarketing");
            values.put(MediaStore.MediaColumns.IS_PENDING, 1);

            itemUri = getContext().getContentResolver().insert(
                    MediaStore.Video.Media.EXTERNAL_CONTENT_URI, values);
            if (itemUri == null) throw new IllegalStateException("MediaStore did not create a working video entry");

            OutputStream stream = getContext().getContentResolver().openOutputStream(itemUri, "w");
            if (stream == null) throw new IllegalStateException("Could not open the MediaStore working stream");

            String sessionId = UUID.randomUUID().toString();
            sessions.put(sessionId, new SaveSession(
                    itemUri, stream, finalName, sourceMimeType, expectedDurationMs));
            JSObject result = new JSObject();
            result.put("sessionId", sessionId);
            result.put("expectedDurationMs", expectedDurationMs);
            call.resolve(result);
        } catch (Exception e) {
            if (itemUri != null) {
                try { getContext().getContentResolver().delete(itemUri, null, null); } catch (Exception ignored) {}
            }
            call.reject("Could not start the local MP4 normalization session", e);
        }
    }
    @PluginMethod
    public void appendChunk(PluginCall call) {
        String sessionId = call.getString("sessionId");
        String encoded = call.getString("base64");
        if (sessionId == null || encoded == null) {
            call.reject("sessionId and base64 are required");
            return;
        }
        if (encoded.length() > MAX_CHUNK_BASE64) {
            call.reject("Video chunk exceeds the safe transfer size");
            return;
        }
        SaveSession session = sessions.get(sessionId);
        if (session == null) {
            call.reject("Video save session was not found");
            return;
        }
        try {
            byte[] bytes = Base64.decode(encoded, Base64.NO_WRAP);
            session.stream.write(bytes);
            session.bytesWritten += bytes.length;
            JSObject result = new JSObject();
            result.put("bytesWritten", bytes.length);
            result.put("totalBytesWritten", session.bytesWritten);
            call.resolve(result);
        } catch (Exception e) {
            call.reject("Could not write video data", e);
        }
    }

    @PluginMethod
    public void finishSave(PluginCall call) {
        String sessionId = call.getString("sessionId");
        SaveSession session = sessionId == null ? null : sessions.remove(sessionId);
        if (session == null) {
            call.reject("Video normalization session was not found");
            return;
        }

        File normalizedFile = new File(getContext().getCacheDir(),
                "wolf-normalized-" + UUID.randomUUID() + ".mp4");
        try {
            if (session.bytesWritten <= 0L) {
                throw new IllegalStateException("No video bytes were received");
            }
            session.stream.flush();
            session.stream.close();
            if (normalizedFile.exists() && !normalizedFile.delete()) {
                throw new IOException("Could not clear the previous normalization output");
            }
        } catch (Exception e) {
            deleteQuietly(session.uri);
            deleteQuietly(normalizedFile);
            call.reject("Could not prepare the recorded video: " + safeMessage(e), e);
            return;
        }

        if ("video/mp4".equals(session.sourceMimeType)) {
            // MP4 is already compressed by MediaRecorder. Repackage the original
            // samples into a regular MP4 container instead of invoking a device encoder.
            new Thread(() -> {
                try {
                    RemuxSummary summary = remuxMp4WithoutReencoding(session.uri, normalizedFile);
                    long durationMs = validateStandardMp4(
                            normalizedFile, session.expectedDurationMs, summary.audioTrackPresent);
                    JSObject saved = publishNormalizedMp4(
                            normalizedFile, session.displayName, durationMs);
                    saved.put("sourceBytesWritten", session.bytesWritten);
                    saved.put("videoSamples", summary.videoSamples);
                    saved.put("audioSamples", summary.audioSamples);
                    saved.put("normalization", "lossless-remux");
                    deleteQuietly(session.uri);
                    deleteQuietly(normalizedFile);
                    call.resolve(saved);
                } catch (Exception e) {
                    deleteQuietly(session.uri);
                    deleteQuietly(normalizedFile);
                    android.util.Log.e("WolfMediaSaver",
                            "Lossless MP4 remux/publish failed: " + safeMessage(e), e);
                    call.reject("تعذر تجهيز MP4 دون إعادة ترميز: " + safeMessage(e), e);
                }
            }, "Wolf-MP4-remux").start();
            return;
        }

        // WebM remains supported for WebViews which cannot record MP4.
        finishWebmWithTransformer(session, normalizedFile, call);
    }

    private static final class RemuxSummary {
        final long videoSamples;
        final long audioSamples;
        final boolean audioTrackPresent;

        RemuxSummary(long videoSamples, long audioSamples, boolean audioTrackPresent) {
            this.videoSamples = videoSamples;
            this.audioSamples = audioSamples;
            this.audioTrackPresent = audioTrackPresent;
        }
    }

    /**
     * Repackages the compressed samples recorded by MediaRecorder into an ordinary,
     * non-fragmented MP4. No decoding or re-encoding occurs, preserving the original
     * video quality and soundtrack while writing normal mvhd/stbl duration metadata.
     */
    private RemuxSummary remuxMp4WithoutReencoding(Uri sourceUri, File outputFile) throws Exception {
        MediaExtractor extractor = new MediaExtractor();
        MediaMuxer muxer = null;
        boolean muxerStarted = false;
        boolean muxerStopped = false;
        int videoOutputTrack = -1;
        int audioOutputTrack = -1;
        int[] outputTrackBySource = null;
        long videoSamples = 0L;
        long audioSamples = 0L;
        long basePresentationTimeUs = -1L;
        long videoLastPresentationTimeUs = -1L;
        long audioLastPresentationTimeUs = -1L;
        boolean hasAudio = false;

        try {
            extractor.setDataSource(getContext(), sourceUri, null);
            int sourceTrackCount = extractor.getTrackCount();
            if (sourceTrackCount <= 0) {
                throw new IOException("MediaExtractor found no tracks in the recorded MP4");
            }

            outputTrackBySource = new int[sourceTrackCount];
            Arrays.fill(outputTrackBySource, -1);
            int maxInputSize = 8 * 1024 * 1024;

            muxer = new MediaMuxer(
                    outputFile.getAbsolutePath(),
                    MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4);

            for (int sourceTrack = 0; sourceTrack < sourceTrackCount; sourceTrack++) {
                MediaFormat format = extractor.getTrackFormat(sourceTrack);
                String mime = format.getString(MediaFormat.KEY_MIME);
                if (mime == null) continue;

                boolean isVideo = mime.startsWith("video/");
                boolean isAudio = mime.startsWith("audio/");
                if (!isVideo && !isAudio) continue;

                if (isVideo && videoOutputTrack >= 0) {
                    throw new IOException("The source contains multiple video tracks; refusing to discard a track");
                }
                if (isAudio && audioOutputTrack >= 0) {
                    throw new IOException("The source contains multiple audio tracks; refusing to discard a track");
                }
                if (isVideo && !("video/avc".equals(mime)
                        || "video/hevc".equals(mime)
                        || "video/mp4v-es".equals(mime))) {
                    throw new IOException("Unsupported MP4 video codec for lossless muxing: " + mime);
                }
                if (isAudio && !("audio/mp4a-latm".equals(mime)
                        || "audio/3gpp".equals(mime)
                        || "audio/amr-wb".equals(mime))) {
                    throw new IOException("Unsupported MP4 audio codec for lossless muxing: " + mime);
                }

                int outputTrack = muxer.addTrack(format);
                outputTrackBySource[sourceTrack] = outputTrack;
                if (isVideo) {
                    videoOutputTrack = outputTrack;
                } else {
                    audioOutputTrack = outputTrack;
                    hasAudio = true;
                }

                if (format.containsKey(MediaFormat.KEY_MAX_INPUT_SIZE)) {
                    int reportedSize = format.getInteger(MediaFormat.KEY_MAX_INPUT_SIZE);
                    if (reportedSize > 0) {
                        maxInputSize = Math.max(maxInputSize,
                                Math.min(32 * 1024 * 1024, reportedSize));
                    }
                }
                extractor.selectTrack(sourceTrack);
            }

            if (videoOutputTrack < 0) {
                throw new IOException("The recorded MP4 has no supported video track");
            }
            if (hasAudio && audioOutputTrack < 0) {
                throw new IOException("The recorded MP4 audio track could not be copied");
            }

            // Rotation is track metadata, not pixels. Keep it as a standard MP4
            // display matrix so the exported portrait video remains upright.
            if (Build.VERSION.SDK_INT >= 23) {
                MediaFormat videoFormat = null;
                for (int i = 0; i < sourceTrackCount; i++) {
                    if (outputTrackBySource[i] == videoOutputTrack) {
                        videoFormat = extractor.getTrackFormat(i);
                        break;
                    }
                }
                if (videoFormat != null && videoFormat.containsKey(MediaFormat.KEY_ROTATION)) {
                    int rotation = videoFormat.getInteger(MediaFormat.KEY_ROTATION);
                    if (rotation == 90 || rotation == 180 || rotation == 270) {
                        muxer.setOrientationHint(rotation);
                    } else if (rotation != 0) {
                        throw new IOException("Unsupported video rotation metadata: " + rotation);
                    }
                }
            }

            muxer.start();
            muxerStarted = true;
            ByteBuffer sampleBuffer = ByteBuffer.allocateDirect(maxInputSize);
            MediaCodec.BufferInfo bufferInfo = new MediaCodec.BufferInfo();

            while (true) {
                int sourceTrack = extractor.getSampleTrackIndex();
                if (sourceTrack < 0) break;

                int outputTrack = outputTrackBySource[sourceTrack];
                if (outputTrack < 0) {
                    throw new IOException("MediaExtractor returned a sample for an unselected track");
                }

                sampleBuffer.clear();
                int sampleSize = extractor.readSampleData(sampleBuffer, 0);
                if (sampleSize < 0) break;
                if (sampleSize == 0) {
                    if (!extractor.advance()) break;
                    continue;
                }
                if (sampleSize > sampleBuffer.capacity()) {
                    throw new IOException("A video sample exceeds the safe muxer buffer size: " + sampleSize);
                }

                long sampleTimeUs = extractor.getSampleTime();
                if (sampleTimeUs < 0L) {
                    throw new IOException("The MP4 contains a sample without a presentation timestamp");
                }
                if (basePresentationTimeUs < 0L) basePresentationTimeUs = sampleTimeUs;
                long presentationTimeUs = sampleTimeUs - basePresentationTimeUs;

                if (outputTrack == videoOutputTrack) {
                    if (videoLastPresentationTimeUs > presentationTimeUs) {
                        throw new IOException("Video presentation timestamps are not monotonic");
                    }
                    videoLastPresentationTimeUs = presentationTimeUs;
                    videoSamples++;
                } else {
                    if (audioLastPresentationTimeUs > presentationTimeUs) {
                        throw new IOException("Audio presentation timestamps are not monotonic");
                    }
                    audioLastPresentationTimeUs = presentationTimeUs;
                    audioSamples++;
                }

                int sampleFlags = extractor.getSampleFlags();
                if ((sampleFlags & MediaExtractor.SAMPLE_FLAG_ENCRYPTED) != 0) {
                    throw new IOException("Encrypted samples cannot be copied to the public MP4");
                }
                int muxerFlags = (sampleFlags & MediaExtractor.SAMPLE_FLAG_SYNC) != 0
                        ? MediaCodec.BUFFER_FLAG_KEY_FRAME : 0;

                bufferInfo.set(0, sampleSize, presentationTimeUs, muxerFlags);
                sampleBuffer.position(0);
                sampleBuffer.limit(sampleSize);
                muxer.writeSampleData(outputTrack, sampleBuffer, bufferInfo);

                if (!extractor.advance()) break;
            }

            if (videoSamples < 2L) {
                throw new IOException("The recorded MP4 contains fewer than two video samples");
            }
            if (hasAudio && audioSamples < 1L) {
                throw new IOException("The recorded audio track contains no audio samples");
            }

            muxer.stop();
            muxerStopped = true;
            muxer.release();
            muxer = null;
            return new RemuxSummary(videoSamples, audioSamples, hasAudio);
        } finally {
            try { extractor.release(); } catch (Exception ignored) {}
            if (muxer != null) {
                if (muxerStarted && !muxerStopped) {
                    try { muxer.stop(); } catch (Exception ignored) {}
                }
                try { muxer.release(); } catch (Exception ignored) {}
            }
        }
    }

    private void finishWebmWithTransformer(SaveSession session, File normalizedFile, PluginCall call) {
        call.setKeepAlive(true);
        final AtomicBoolean completed = new AtomicBoolean(false);
        getActivity().runOnUiThread(() -> {
            try {
                Transformer transformer = new Transformer.Builder(getContext())
                        .setVideoMimeType(MimeTypes.VIDEO_H264)
                        .setAudioMimeType(MimeTypes.AUDIO_AAC)
                        .setPortraitEncodingEnabled(false)
                        .setUsePlatformDiagnostics(false)
                        .addListener(new Transformer.Listener() {
                            @Override
                            public void onCompleted(androidx.media3.transformer.Composition composition,
                                    ExportResult exportResult) {
                                if (!completed.compareAndSet(false, true)) return;
                                new Thread(() -> {
                                    try {
                                        boolean sourceHasAudio = hasTrack(session.uri, "audio/");
                                        long durationMs = validateStandardMp4(
                                                normalizedFile, session.expectedDurationMs, sourceHasAudio);
                                        JSObject saved = publishNormalizedMp4(
                                                normalizedFile, session.displayName, durationMs);
                                        saved.put("sourceBytesWritten", session.bytesWritten);
                                        saved.put("container", "standard-mp4");
                                        saved.put("normalization", "webm-transcode");
                                        deleteQuietly(session.uri);
                                        deleteQuietly(normalizedFile);
                                        call.resolve(saved);
                                    } catch (Exception e) {
                                        deleteQuietly(session.uri);
                                        deleteQuietly(normalizedFile);
                                        android.util.Log.e("WolfMediaSaver",
                                                "WebM conversion failed: " + safeMessage(e), e);
                                        call.reject("تعذر اعتماد MP4 الناتج من WebM: " + safeMessage(e), e);
                                    }
                                }, "Wolf-WebM-publish").start();
                            }

                            @Override
                            public void onError(androidx.media3.transformer.Composition composition,
                                    ExportResult exportResult, ExportException exportException) {
                                if (!completed.compareAndSet(false, true)) return;
                                deleteQuietly(session.uri);
                                deleteQuietly(normalizedFile);
                                android.util.Log.e("WolfMediaSaver",
                                        "WebM Media3 conversion failed, code=" + exportException.errorCode,
                                        exportException);
                                call.reject("تعذر تحويل تسجيل WebM إلى MP4: " + safeMessage(exportException)
                                        + " [Media3 code=" + exportException.errorCode + "]", exportException);
                            }
                        })
                        .build();
                transformer.start(new MediaItem.Builder().setUri(session.uri)
                        .setClippingConfiguration(new MediaItem.ClippingConfiguration.Builder()
                                .setStartPositionMs(0L)
                                .setEndPositionMs(session.expectedDurationMs)
                                .build()).build(), normalizedFile.getAbsolutePath());
            } catch (Exception e) {
                if (completed.compareAndSet(false, true)) {
                    deleteQuietly(session.uri);
                    deleteQuietly(normalizedFile);
                    android.util.Log.e("WolfMediaSaver",
                            "WebM Transformer could not start: " + safeMessage(e), e);
                    call.reject("تعذر بدء تحويل تسجيل WebM إلى MP4: " + safeMessage(e), e);
                }
            }
        });
    }


    private String safeMessage(Throwable error) {
        if (error == null) return "سبب غير معروف";
        String message = error.getMessage();
        return message == null || message.trim().isEmpty()
                ? error.getClass().getSimpleName() : message;
    }

    private void deleteQuietly(Uri uri) {
        if (uri == null) return;
        try { getContext().getContentResolver().delete(uri, null, null); } catch (Exception ignored) {}
    }

    private void deleteQuietly(File file) {
        if (file == null || !file.exists()) return;
        try { file.delete(); } catch (Exception ignored) {}
    }

    private boolean hasTrack(Uri uri, String mimePrefix) throws IOException {
        MediaExtractor extractor = new MediaExtractor();
        try {
            extractor.setDataSource(getContext(), uri, null);
            for (int i = 0; i < extractor.getTrackCount(); i++) {
                MediaFormat format = extractor.getTrackFormat(i);
                String mime = format.getString(MediaFormat.KEY_MIME);
                if (mime != null && mime.startsWith(mimePrefix)) return true;
            }
            return false;
        } finally {
            extractor.release();
        }
    }

    private boolean hasTrack(File file, String mimePrefix) throws IOException {
        MediaExtractor extractor = new MediaExtractor();
        try {
            extractor.setDataSource(file.getAbsolutePath());
            for (int i = 0; i < extractor.getTrackCount(); i++) {
                MediaFormat format = extractor.getTrackFormat(i);
                String mime = format.getString(MediaFormat.KEY_MIME);
                if (mime != null && mime.startsWith(mimePrefix)) return true;
            }
            return false;
        } finally {
            extractor.release();
        }
    }

    private long validateStandardMp4(File file, long expectedDurationMs,
            boolean sourceHasAudio) throws Exception {
        if (file == null || !file.isFile() || file.length() < 1024L) {
            throw new IOException("The MP4 exporter returned an empty output file");
        }
        if (!hasTrack(file, "video/")) {
            throw new IOException("The normalized MP4 does not contain a video track");
        }
        if (sourceHasAudio && !hasTrack(file, "audio/")) {
            throw new IOException("The normalized MP4 lost the recorded audio track");
        }

        Mp4MovieHeader movie = inspectMovieHeader(file);
        if (!movie.hasMovieHeader || movie.durationMs <= 0L) {
            throw new IOException("The MP4 mvhd duration field is missing or zero");
        }
        if (movie.hasMovieExtends) {
            throw new IOException("The MP4 output is still fragmented and cannot be shared safely");
        }

        MediaMetadataRetriever retriever = new MediaMetadataRetriever();
        long retrieverDurationMs;
        try {
            retriever.setDataSource(file.getAbsolutePath());
            String durationValue = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION);
            retrieverDurationMs = durationValue == null ? 0L : Long.parseLong(durationValue);
        } finally {
            try { retriever.release(); } catch (Exception ignored) {}
        }
        if (retrieverDurationMs <= 0L) {
            throw new IOException("Android could not read the final MP4 duration metadata");
        }

        long allowedDifferenceMs = Math.max(2500L, Math.round(expectedDurationMs * 0.05d));
        if (Math.abs(movie.durationMs - expectedDurationMs) > allowedDifferenceMs) {
            throw new IOException("The MP4 movie-header duration does not match the source video duration");
        }
        if (Math.abs(retrieverDurationMs - expectedDurationMs) > allowedDifferenceMs) {
            throw new IOException("Android reports a different duration for the normalized MP4");
        }
        if (Math.abs(movie.durationMs - retrieverDurationMs) > 1500L) {
            throw new IOException("The MP4 header and Android duration parser disagree");
        }
        return retrieverDurationMs;
    }

    private static final class Mp4MovieHeader {
        boolean hasMovieHeader;
        boolean hasMovieExtends;
        long durationMs;
    }

    private Mp4MovieHeader inspectMovieHeader(File file) throws IOException {
        Mp4MovieHeader result = new Mp4MovieHeader();
        try (RandomAccessFile input = new RandomAccessFile(file, "r")) {
            long fileLength = input.length();
            long position = 0L;
            while (position + 8L <= fileLength) {
                input.seek(position);
                long atomSize = readUInt32(input);
                String atomType = readFourCc(input);
                int headerSize = 8;
                if (atomSize == 1L) {
                    atomSize = input.readLong();
                    headerSize = 16;
                } else if (atomSize == 0L) {
                    atomSize = fileLength - position;
                }
                if (atomSize < headerSize || position + atomSize > fileLength) {
                    throw new IOException("The MP4 contains an invalid top-level atom");
                }
                if ("moov".equals(atomType)) {
                    inspectMoov(input, position + headerSize, position + atomSize, result);
                    break;
                }
                position += atomSize;
            }
        }
        return result;
    }

    private void inspectMoov(RandomAccessFile input, long start, long end,
            Mp4MovieHeader result) throws IOException {
        long position = start;
        while (position + 8L <= end) {
            input.seek(position);
            long atomSize = readUInt32(input);
            String atomType = readFourCc(input);
            int headerSize = 8;
            if (atomSize == 1L) {
                atomSize = input.readLong();
                headerSize = 16;
            } else if (atomSize == 0L) {
                atomSize = end - position;
            }
            if (atomSize < headerSize || position + atomSize > end) {
                throw new IOException("The MP4 movie box contains an invalid atom");
            }
            long contentStart = position + headerSize;
            if ("mvex".equals(atomType)) {
                result.hasMovieExtends = true;
            } else if ("mvhd".equals(atomType)) {
                input.seek(contentStart);
                int version = input.readUnsignedByte();
                input.skipBytes(3); // Full-box flags.
                long timescale;
                long duration;
                if (version == 0) {
                    input.skipBytes(8); // Creation and modification times.
                    timescale = readUInt32(input);
                    duration = readUInt32(input);
                } else if (version == 1) {
                    input.skipBytes(16); // 64-bit creation and modification times.
                    timescale = readUInt32(input);
                    duration = input.readLong();
                } else {
                    throw new IOException("Unsupported MP4 movie-header version");
                }
                if (timescale <= 0L || duration <= 0L) {
                    throw new IOException("The MP4 movie-header duration is zero");
                }
                result.durationMs = Math.round((double) duration * 1000.0d / (double) timescale);
                result.hasMovieHeader = result.durationMs > 0L;
            }
            position += atomSize;
        }
    }

    private long readUInt32(RandomAccessFile input) throws IOException {
        return input.readInt() & 0xffffffffL;
    }

    private String readFourCc(RandomAccessFile input) throws IOException {
        byte[] value = new byte[4];
        input.readFully(value);
        return new String(value, java.nio.charset.StandardCharsets.US_ASCII);
    }

    private JSObject publishNormalizedMp4(File normalizedFile, String displayName,
            long durationMs) throws Exception {
        if (normalizedFile.length() <= 0L) {
            throw new IOException("The normalized MP4 is empty");
        }

        Uri publishedUri = null;
        try {
            ContentValues values = new ContentValues();
            values.put(MediaStore.MediaColumns.DISPLAY_NAME, displayName);
            values.put(MediaStore.MediaColumns.DATE_ADDED, System.currentTimeMillis() / 1000L);
            values.put(MediaStore.MediaColumns.DATE_MODIFIED, System.currentTimeMillis() / 1000L);
            values.put(MediaStore.MediaColumns.MIME_TYPE, "video/mp4");
            values.put(MediaStore.MediaColumns.RELATIVE_PATH,
                    Environment.DIRECTORY_MOVIES + "/AffiliateMarketing");
            values.put(MediaStore.MediaColumns.IS_PENDING, 1);

            publishedUri = getContext().getContentResolver().insert(
                    MediaStore.Video.Media.EXTERNAL_CONTENT_URI, values);
            if (publishedUri == null) {
                throw new IllegalStateException("MediaStore did not create the final standard MP4 item");
            }

            long copiedBytes = 0L;
            try (FileInputStream input = new FileInputStream(normalizedFile);
                 OutputStream output = getContext().getContentResolver().openOutputStream(publishedUri, "w")) {
                if (output == null) throw new IOException("Could not open the final MediaStore output stream");
                byte[] buffer = new byte[64 * 1024];
                int count;
                while ((count = input.read(buffer)) != -1) {
                    output.write(buffer, 0, count);
                    copiedBytes += count;
                }
                output.flush();
            }
            if (copiedBytes != normalizedFile.length()) {
                throw new IOException("The final MediaStore copy is incomplete");
            }

            ContentValues publish = new ContentValues();
            publish.put(MediaStore.MediaColumns.IS_PENDING, 0);
            publish.put(MediaStore.MediaColumns.DATE_ADDED, System.currentTimeMillis() / 1000L);
            publish.put(MediaStore.MediaColumns.DATE_MODIFIED, System.currentTimeMillis() / 1000L);
            int changed = getContext().getContentResolver().update(publishedUri, publish, null, null);
            if (changed < 1) throw new IllegalStateException("MediaStore could not publish the final MP4");
            getContext().getContentResolver().notifyChange(publishedUri, null);

            long publishedSize;
            try (Cursor cursor = getContext().getContentResolver().query(
                    publishedUri,
                    new String[] {MediaStore.MediaColumns.SIZE, MediaStore.MediaColumns.IS_PENDING},
                    null, null, null)) {
                if (cursor == null || !cursor.moveToFirst()) {
                    throw new IllegalStateException("MediaStore did not return the final MP4 row");
                }
                publishedSize = cursor.getLong(cursor.getColumnIndexOrThrow(MediaStore.MediaColumns.SIZE));
                int pendingColumn = cursor.getColumnIndexOrThrow(MediaStore.MediaColumns.IS_PENDING);
                if (cursor.getInt(pendingColumn) != 0) {
                    throw new IllegalStateException("MediaStore kept the final MP4 in pending state");
                }
            }
            if (publishedSize != copiedBytes) {
                throw new IllegalStateException("The published MP4 size does not match the normalized file");
            }

            JSObject result = new JSObject();
            result.put("uri", publishedUri.toString());
            result.put("fileName", displayName);
            result.put("relativePath", "Movies/AffiliateMarketing/" + displayName);
            result.put("mimeType", "video/mp4");
            result.put("bytesWritten", copiedBytes);
            result.put("publishedSize", publishedSize);
            result.put("durationMs", durationMs);
            return result;
        } catch (Exception e) {
            deleteQuietly(publishedUri);
            throw e;
        }
    }
    @PluginMethod
    public void abortSave(PluginCall call) {
        String sessionId = call.getString("sessionId");
        SaveSession session = sessionId == null ? null : sessions.remove(sessionId);
        if (session != null) {
            try { session.stream.close(); } catch (Exception ignored) {}
            try { getContext().getContentResolver().delete(session.uri, null, null); } catch (Exception ignored) {}
        }
        call.resolve();
    }

    /* حفظ صورة المنتج في معرض الهاتف (MediaStore.Images) لكاروسيل فيسبوك — قرار المستخدم ٢١ ديسمبر ٢٠٢٦.
       نفس آلية MediaStore المستخدمة في حفظ الفيديو، بس على مسار الصور: Pictures/WolfCodeS. */
    @PluginMethod
    public void saveImage(PluginCall call) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            call.reject("MediaStore RELATIVE_PATH requires Android 10 or newer");
            return;
        }
        String encoded = call.getString("base64");
        String mimeType = call.getString("mimeType", "image/jpeg");
        if (encoded == null || encoded.isEmpty()) {
            call.reject("base64 is required");
            return;
        }
        if (encoded.length() > MAX_IMAGE_BASE64) {
            call.reject("Image exceeds the safe transfer size");
            return;
        }
        String extension;
        if ("image/jpeg".equals(mimeType)) extension = ".jpg";
        else if ("image/png".equals(mimeType)) extension = ".png";
        else if ("image/webp".equals(mimeType)) extension = ".webp";
        else {
            call.reject("Only JPEG, PNG and WebP images can be saved");
            return;
        }
        String requestedName = call.getString("fileName", "wolf-image");
        String baseName = requestedName == null ? "wolf-image" : requestedName.replaceAll("[^A-Za-z0-9._-]", "_");
        baseName = baseName.replaceAll("\\.(jpg|jpeg|png|webp)$", "");
        if (baseName.isEmpty()) baseName = "wolf-image";
        String finalName = baseName + extension;

        Uri itemUri = null;
        try {
            byte[] bytes = Base64.decode(encoded, Base64.NO_WRAP);
            if (bytes.length == 0) throw new IOException("The image payload is empty");

            ContentValues values = new ContentValues();
            values.put(MediaStore.MediaColumns.DISPLAY_NAME, finalName);
            values.put(MediaStore.MediaColumns.DATE_ADDED, System.currentTimeMillis() / 1000L);
            values.put(MediaStore.MediaColumns.DATE_MODIFIED, System.currentTimeMillis() / 1000L);
            values.put(MediaStore.MediaColumns.MIME_TYPE, mimeType);
            values.put(MediaStore.MediaColumns.RELATIVE_PATH,
                    Environment.DIRECTORY_PICTURES + "/WolfCodeS");
            values.put(MediaStore.MediaColumns.IS_PENDING, 1);

            itemUri = getContext().getContentResolver().insert(
                    MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values);
            if (itemUri == null) throw new IllegalStateException("MediaStore did not create an image entry");

            try (OutputStream stream = getContext().getContentResolver().openOutputStream(itemUri, "w")) {
                if (stream == null) throw new IOException("Could not open the MediaStore image stream");
                stream.write(bytes);
                stream.flush();
            }

            ContentValues publish = new ContentValues();
            publish.put(MediaStore.MediaColumns.IS_PENDING, 0);
            publish.put(MediaStore.MediaColumns.DATE_MODIFIED, System.currentTimeMillis() / 1000L);
            int changed = getContext().getContentResolver().update(itemUri, publish, null, null);
            if (changed < 1) throw new IllegalStateException("MediaStore could not publish the image");
            getContext().getContentResolver().notifyChange(itemUri, null);

            long publishedSize;
            try (Cursor cursor = getContext().getContentResolver().query(
                    itemUri,
                    new String[] {MediaStore.MediaColumns.SIZE},
                    null, null, null)) {
                if (cursor == null || !cursor.moveToFirst()) {
                    throw new IllegalStateException("MediaStore did not return the image row");
                }
                publishedSize = cursor.getLong(cursor.getColumnIndexOrThrow(MediaStore.MediaColumns.SIZE));
            }
            if (publishedSize != bytes.length) {
                throw new IllegalStateException("The published image size does not match the payload");
            }

            JSObject result = new JSObject();
            result.put("uri", itemUri.toString());
            result.put("fileName", finalName);
            result.put("relativePath", "Pictures/WolfCodeS/" + finalName);
            result.put("mimeType", mimeType);
            result.put("bytesWritten", bytes.length);
            call.resolve(result);
        } catch (Exception e) {
            deleteQuietly(itemUri);
            call.reject("Could not save the image to the phone gallery", e);
        }
    }

    @PluginMethod
    public void share(PluginCall call) {
        String uriText = call.getString("uri");
        String mimeType = call.getString("mimeType", "video/mp4");
        if (uriText == null || uriText.trim().isEmpty()) {
            call.reject("A saved media URI is required for sharing");
            return;
        }
        try {
            Uri uri = Uri.parse(uriText);
            Intent send = new Intent(Intent.ACTION_SEND);
            send.setType(mimeType);
            send.putExtra(Intent.EXTRA_STREAM, uri);
            send.setClipData(ClipData.newUri(getContext().getContentResolver(), "Affiliate Marketing video", uri));
            send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);

            Intent chooser = Intent.createChooser(send, "مشاركة الفيديو");
            chooser.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            getActivity().startActivity(chooser);
            call.resolve();
        } catch (Exception e) {
            call.reject("Could not open the Android share sheet", e);
        }
    }

    /* ---------- generic document save (CSV / JSON / WAV) ----------
       The CSV/JSON/WAV buttons used to end at an <a download> blob click, which the
       Android WebView drops because no DownloadListener is registered. These three
       methods stream the same Blob into the shared Downloads folder through
       MediaStore, so the file is visible in /sdcard/Download on Android 10+.
       Nothing about names, columns or the video pipeline changes here. */
    private static final class DocumentSession {
        final Uri uri;
        final OutputStream stream;
        final String displayName;
        final String mimeType;
        long bytesWritten;
        DocumentSession(Uri uri, OutputStream stream, String displayName, String mimeType) {
            this.uri = uri; this.stream = stream; this.displayName = displayName;
            this.mimeType = mimeType; this.bytesWritten = 0L;
        }
    }
    private final ConcurrentHashMap<String, DocumentSession> documents = new ConcurrentHashMap<>();

    @PluginMethod
    public void beginDocument(PluginCall call) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            call.reject("MediaStore Downloads requires Android 10 or newer");
            return;
        }
        String requestedName = call.getString("fileName", "document.txt");
        String mimeType = call.getString("mimeType", "application/octet-stream");
        String safeName = requestedName == null ? "" : requestedName.replaceAll("[^A-Za-z0-9._-]", "_");
        safeName = safeName.replaceAll("^\\.+", "");
        if (safeName.isEmpty()) safeName = "document.txt";
        if (mimeType == null || mimeType.trim().isEmpty()) mimeType = "application/octet-stream";

        Uri itemUri = null;
        try {
            ContentValues values = new ContentValues();
            values.put(MediaStore.MediaColumns.DISPLAY_NAME, safeName);
            values.put(MediaStore.MediaColumns.DATE_ADDED, System.currentTimeMillis() / 1000L);
            values.put(MediaStore.MediaColumns.DATE_MODIFIED, System.currentTimeMillis() / 1000L);
            values.put(MediaStore.MediaColumns.MIME_TYPE, mimeType);
            values.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
            values.put(MediaStore.MediaColumns.IS_PENDING, 1);

            itemUri = getContext().getContentResolver().insert(
                    MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
            if (itemUri == null) throw new IllegalStateException("MediaStore did not create a Downloads entry");

            OutputStream stream = getContext().getContentResolver().openOutputStream(itemUri, "w");
            if (stream == null) throw new IllegalStateException("Could not open the Downloads output stream");

            String sessionId = UUID.randomUUID().toString();
            documents.put(sessionId, new DocumentSession(itemUri, stream, safeName, mimeType));
            JSObject result = new JSObject();
            result.put("sessionId", sessionId);
            result.put("fileName", safeName);
            call.resolve(result);
        } catch (Exception e) {
            if (itemUri != null) {
                try { getContext().getContentResolver().delete(itemUri, null, null); } catch (Exception ignored) {}
            }
            call.reject("Could not start the document save: " + safeMessage(e), e);
        }
    }

    @PluginMethod
    public void appendDocumentChunk(PluginCall call) {
        String sessionId = call.getString("sessionId");
        String encoded = call.getString("base64");
        if (sessionId == null || encoded == null) {
            call.reject("sessionId and base64 are required");
            return;
        }
        if (encoded.length() > MAX_CHUNK_BASE64) {
            call.reject("Document chunk exceeds the safe transfer size");
            return;
        }
        DocumentSession session = documents.get(sessionId);
        if (session == null) {
            call.reject("Document save session was not found");
            return;
        }
        try {
            byte[] bytes = Base64.decode(encoded, Base64.NO_WRAP);
            session.stream.write(bytes);
            session.bytesWritten += bytes.length;
            JSObject result = new JSObject();
            result.put("bytesWritten", bytes.length);
            result.put("totalBytesWritten", session.bytesWritten);
            call.resolve(result);
        } catch (Exception e) {
            call.reject("Could not write document data", e);
        }
    }

    @PluginMethod
    public void finishDocument(PluginCall call) {
        String sessionId = call.getString("sessionId");
        DocumentSession session = sessionId == null ? null : documents.remove(sessionId);
        if (session == null) {
            call.reject("Document save session was not found");
            return;
        }
        try {
            session.stream.flush();
            session.stream.close();
            if (session.bytesWritten <= 0L) throw new IOException("The saved document is empty");

            ContentValues publish = new ContentValues();
            publish.put(MediaStore.MediaColumns.IS_PENDING, 0);
            publish.put(MediaStore.MediaColumns.DATE_MODIFIED, System.currentTimeMillis() / 1000L);
            int changed = getContext().getContentResolver().update(session.uri, publish, null, null);
            if (changed < 1) throw new IllegalStateException("MediaStore could not publish the document");
            getContext().getContentResolver().notifyChange(session.uri, null);

            long publishedSize;
            String publishedName;
            try (Cursor cursor = getContext().getContentResolver().query(
                    session.uri,
                    new String[] {MediaStore.MediaColumns.SIZE, MediaStore.MediaColumns.IS_PENDING,
                            MediaStore.MediaColumns.DISPLAY_NAME},
                    null, null, null)) {
                if (cursor == null || !cursor.moveToFirst()) {
                    throw new IllegalStateException("MediaStore did not return the document row");
                }
                publishedSize = cursor.getLong(cursor.getColumnIndexOrThrow(MediaStore.MediaColumns.SIZE));
                int pendingColumn = cursor.getColumnIndexOrThrow(MediaStore.MediaColumns.IS_PENDING);
                if (cursor.getInt(pendingColumn) != 0) {
                    throw new IllegalStateException("MediaStore kept the document in pending state");
                }
                publishedName = cursor.getString(cursor.getColumnIndexOrThrow(MediaStore.MediaColumns.DISPLAY_NAME));
            }
            if (publishedSize != session.bytesWritten) {
                throw new IllegalStateException("The published document size does not match the bytes written");
            }
            if (publishedName == null || publishedName.isEmpty()) publishedName = session.displayName;

            JSObject result = new JSObject();
            result.put("uri", session.uri.toString());
            result.put("fileName", publishedName);
            result.put("relativePath", Environment.DIRECTORY_DOWNLOADS + "/" + publishedName);
            result.put("mimeType", session.mimeType);
            result.put("bytesWritten", session.bytesWritten);
            result.put("publishedSize", publishedSize);
            call.resolve(result);
        } catch (Exception e) {
            deleteQuietly(session.uri);
            call.reject("Could not finish saving the document: " + safeMessage(e), e);
        }
    }

    @PluginMethod
    public void abortDocument(PluginCall call) {
        String sessionId = call.getString("sessionId");
        DocumentSession session = sessionId == null ? null : documents.remove(sessionId);
        if (session != null) {
            try { session.stream.close(); } catch (Exception ignored) {}
            try { getContext().getContentResolver().delete(session.uri, null, null); } catch (Exception ignored) {}
        }
        call.resolve();
    }
}
