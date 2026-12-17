package com.wolfcodes.fullstackmarketer;

import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.ImageDecoder;
import android.os.Build;
import android.util.Base64;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.ByteArrayOutputStream;
import java.nio.ByteBuffer;

/* محوّل صور أصلي: بياخد صورة بأي صيغة يدعمها أندرويد (avif من API 31، وheif من API 28) ويرجّعها PNG.
   السبب: الويب فيو بيرفض بعض صور avif الحديثة (خطأ السجل `69689.avif: تعذر قراءة الصورة`)،
   وأندرويد نفسه بيفكّها. المحوّل بيصغّر لأقصى ضلع 1600 بكسل عشان الصورة ما تتفكش بحجمها الكامل. */
@CapacitorPlugin(name = "WolfImageConvert")
public class WolfImageConvertPlugin extends Plugin {

    private static final int MAX_SIDE = 1600;

    @PluginMethod
    public void toPng(PluginCall call) {
        String dataUrl = call.getString("dataUrl");
        if (dataUrl == null || dataUrl.length() == 0) {
            call.reject("missing-data");
            return;
        }
        int comma = dataUrl.indexOf(',');
        String base64 = comma >= 0 ? dataUrl.substring(comma + 1) : dataUrl;
        byte[] bytes;
        try {
            bytes = Base64.decode(base64, Base64.DEFAULT);
        } catch (IllegalArgumentException e) {
            call.reject("bad-base64");
            return;
        }
        Bitmap bitmap = decode(bytes);
        if (bitmap == null) {
            call.reject("decode-failed");
            return;
        }
        try {
            bitmap = scaleDown(bitmap);
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            bitmap.compress(Bitmap.CompressFormat.PNG, 100, out);
            JSObject ret = new JSObject();
            ret.put("dataUrl", "data:image/png;base64," + Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP));
            ret.put("width", bitmap.getWidth());
            ret.put("height", bitmap.getHeight());
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("encode-failed");
        } finally {
            bitmap.recycle();
        }
    }

    private Bitmap decode(byte[] bytes) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            try {
                ImageDecoder.Source source = ImageDecoder.createSource(ByteBuffer.wrap(bytes));
                return ImageDecoder.decodeBitmap(source, new ImageDecoder.OnHeaderDecodedListener() {
                    @Override
                    public void onHeaderDecoded(ImageDecoder decoder, ImageDecoder.ImageInfo info, ImageDecoder.Source src) {
                        decoder.setAllocator(ImageDecoder.ALLOCATOR_SOFTWARE);
                        int w = info.getSize().getWidth();
                        int h = info.getSize().getHeight();
                        int longSide = Math.max(w, h);
                        if (longSide > MAX_SIDE) {
                            int sample = Math.max(1, Math.round((float) longSide / (float) MAX_SIDE));
                            decoder.setTargetSampleSize(sample);
                        }
                    }
                });
            } catch (Throwable ignored) {
                /* بنكمّل على BitmapFactory تحت */
            }
        }
        try {
            return BitmapFactory.decodeByteArray(bytes, 0, bytes.length);
        } catch (Throwable ignored) {
            return null;
        }
    }

    private Bitmap scaleDown(Bitmap bitmap) {
        int w = bitmap.getWidth();
        int h = bitmap.getHeight();
        int longSide = Math.max(w, h);
        if (longSide <= MAX_SIDE) return bitmap;
        float k = (float) MAX_SIDE / (float) longSide;
        Bitmap out = Bitmap.createScaledBitmap(bitmap, Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k)), true);
        if (out != bitmap) bitmap.recycle();
        return out;
    }
}
