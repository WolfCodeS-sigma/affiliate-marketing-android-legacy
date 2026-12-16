package com.wolfcodes.fullstackmarketer;

import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import android.util.Base64;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;

@CapacitorPlugin(name = "WolfNativeTts")
public class WolfNativeTtsPlugin extends Plugin {
    private static final String GOOGLE_TTS_PACKAGE = "com.google.android.tts";

    @PluginMethod
    public void synthesizeScenes(PluginCall call) {
        JSArray input = call.getArray("texts");
        String localeTag = call.getString("locale", "ar-EG");
        if (input == null || input.length() < 1 || input.length() > 8) {
            call.reject("texts must contain between one and eight scene strings");
            return;
        }
        final List<String> scenes = new ArrayList<>();
        for (int i = 0; i < input.length(); i++) {
            String scene = input.optString(i, "");
            if (scene == null) scene = "";
            scene = scene.trim();
            if (scene.length() > 1800) {
                call.reject("A scene is too long for on-device speech synthesis");
                return;
            }
            scenes.add(scene);
        }
        // سرعة النطق (speakingRate) بقت بتيجي من التطبيق: ١ = سرعة المحرك الأساسية،
        // والتطبيق بيصحّحها لما المدة المستهدفة تحتاج كده (قرار المستخدم ١٦ ديسمبر ٢٠٢٦).
        double rateValue = 1.0;
        try {
            Double requested = call.getDouble("rate");
            if (requested != null) rateValue = requested;
        } catch (Exception ignored) {}
        if (!(rateValue > 0) || Double.isNaN(rateValue)) rateValue = 1.0;
        final float rate = (float) Math.max(0.6, Math.min(1.6, rateValue));
        getActivity().runOnUiThread(() -> initializeEngine(call, scenes, localeTag, true, rate));
    }

    private void initializeEngine(final PluginCall call, final List<String> scenes,
            final String localeTag, final boolean preferGoogle, final float rate) {
        final TextToSpeech[] holder = new TextToSpeech[1];
        TextToSpeech.OnInitListener listener = status -> {
            TextToSpeech engine = holder[0];
            if (status != TextToSpeech.SUCCESS) {
                if (engine != null) engine.shutdown();
                if (preferGoogle) {
                    initializeEngine(call, scenes, localeTag, false, rate);
                } else {
                    call.reject("تعذّر تهيئة محرك تحويل النص إلى كلام في Android");
                }
                return;
            }
            final String wantGender = call.getString("gender", "male");
            final boolean wantsFemale = "female".equalsIgnoreCase(wantGender);
            Voice selected = wantsFemale ? chooseFemaleArabicVoice(engine, localeTag) : chooseArabicVoice(engine, localeTag);
            if (selected == null) {
                engine.shutdown();
                if (preferGoogle) {
                    initializeEngine(call, scenes, localeTag, false, rate);
                } else {
                    if (wantsFemale) {
                    call.reject("NO_FEMALE_ARABIC_VOICE: لم يعثر جهازك على صوت عربي نسائي مثبت. المشكلة في الجهاز مش في التطبيق — ثبّت أصوات Google أو صوت عربي نسائي من إعدادات الصوت في الجهاز.");
                    } else {
                        call.reject("NO_MALE_ARABIC_VOICE: لم يعثر Android على صوت عربي رجالي مثبت. يدعم التطبيق أصوات Google العربية ard وare؛ نزّل بيانات الصوت العربي ثم أعد المحاولة.");
                    }
                }
                return;
            }
            Locale locale = selected.getLocale();
            try {
                int voiceStatus = engine.setVoice(selected);
                if (voiceStatus != TextToSpeech.SUCCESS) {
                    throw new IllegalStateException("Android refused the selected male Arabic voice: " + voiceStatus);
                }
                engine.setSpeechRate(0.98f * rate);
                // Gender is selected from the actual Google Arabic voice ID, not simulated by pitch.
                engine.setPitch(1.0f);
            } catch (Exception e) {
                engine.shutdown();
                if (preferGoogle) initializeEngine(call, scenes, localeTag, false, rate);
                else call.reject("تعذّر إعداد الصوت العربي الرجالي على Android", e);
                return;
            }
            String engineName = preferGoogle ? GOOGLE_TTS_PACKAGE
                    : (engine.getDefaultEngine() == null ? "Android TTS" : engine.getDefaultEngine());
            String voiceName = selected.getName();
            synthesizeSceneAt(engine,call,scenes,new JSArray(),locale,voiceName,engineName,wantsFemale?"female":"male",0);
        };

        try {
            holder[0] = preferGoogle
                ? new TextToSpeech(getContext(),listener,GOOGLE_TTS_PACKAGE)
                : new TextToSpeech(getContext(),listener);
        } catch (Exception e) {
            if (preferGoogle) initializeEngine(call,scenes,localeTag,false,rate);
            else call.reject("تعذّر تشغيل محرك Android Text-to-Speech",e);
        }
    }

    private int genderPreference(Voice voice) {
        if (voice == null) return 0;
        String name = voice.getName() == null ? "" : voice.getName().toLowerCase(Locale.ROOT);
        // Google Speech Services Arabic voice IDs: ard and are are male;
        // arc and arz are female. These are actual engine voice IDs.
        if (name.contains("ar-xa-x-ard-") || name.contains("ar-xa-x-are-")) return 1000;
        if (name.contains("ar-xa-x-arc-") || name.contains("ar-xa-x-arz-")) return -1000;

        StringBuilder metadata = new StringBuilder(name);
        try {
            Set<String> features = voice.getFeatures();
            if (features != null) {
                for (String feature : features) {
                    if (feature != null) metadata.append(' ').append(feature.toLowerCase(Locale.ROOT));
                }
            }
        } catch (Exception ignored) {}
        String value = metadata.toString();
        boolean female = hasGenderToken(value, "female");
        boolean male = hasGenderToken(value, "male") || hasGenderToken(value, "masculine");
        if (female && !male) return -1000;
        return male ? 900 : 0;
    }

    private boolean hasGenderToken(String value, String gender) {
        if (value == null || gender == null) return false;
        Pattern pattern = Pattern.compile("(^|[^a-z])" + Pattern.quote(gender)
                + "([_-]?\\d+)?([^a-z]|$)", Pattern.CASE_INSENSITIVE);
        return pattern.matcher(value).find();
    }

    private Voice chooseArabicVoice(TextToSpeech engine, String requestedTag) {
        try {
            Set<Voice> voices = engine.getVoices();
            if (voices == null) return null;
            Locale requested = Locale.forLanguageTag(requestedTag == null ? "ar-EG" : requestedTag);
            Voice best = null;
            int bestScore = Integer.MIN_VALUE;
            for (Voice voice : voices) {
                Locale voiceLocale = voice.getLocale();
                if (voiceLocale == null || !"ar".equalsIgnoreCase(voiceLocale.getLanguage())) continue;
                int gender = genderPreference(voice);
                // Never silently accept an unclassified/female voice as the requested male voice.
                if (gender <= 0) continue;
                int score = gender * 100;
                if (voiceLocale.toLanguageTag().equalsIgnoreCase(requested.toLanguageTag())) score += 40;
                if (!requested.getCountry().isEmpty()
                        && requested.getCountry().equalsIgnoreCase(voiceLocale.getCountry())) score += 24;
                if ("EG".equalsIgnoreCase(voiceLocale.getCountry())) score += 14;
                if ("SA".equalsIgnoreCase(voiceLocale.getCountry())) score += 12;
                if ("XA".equalsIgnoreCase(voiceLocale.getCountry())) score += 10;
                if (!voice.isNetworkConnectionRequired()) score += 3;
                score += Math.max(0, voice.getQuality());
                if (score > bestScore) { best=voice;bestScore=score; }
            }
            return best;
        } catch (Exception ignored) {
            return null;
        }
    }

    private int femaleGenderPreference(Voice voice) {
        if (voice == null) return 0;
        String name = voice.getName() == null ? "" : voice.getName().toLowerCase(Locale.ROOT);
        if (name.contains("ar-xa-x-arc-") || name.contains("ar-xa-x-arz-")) return 1000;
        if (name.contains("ar-xa-x-ard-") || name.contains("ar-xa-x-are-")) return -1000;
        StringBuilder metadata = new StringBuilder(name);
        try {
            Set<String> features = voice.getFeatures();
            if (features != null) {
                for (String feature : features) {
                    if (feature != null) metadata.append(' ').append(feature.toLowerCase(Locale.ROOT));
                }
            }
        } catch (Exception ignored) {}
        String value = metadata.toString();
        boolean female = hasGenderToken(value, "female");
        boolean male = hasGenderToken(value, "male") || hasGenderToken(value, "masculine");
        if (male && !female) return -1000;
        return female ? 900 : 0;
    }

    private Voice chooseFemaleArabicVoice(TextToSpeech engine, String requestedTag) {
        try {
            Set<Voice> voices = engine.getVoices();
            if (voices == null) return null;
            Locale requested = Locale.forLanguageTag(requestedTag == null ? "ar-EG" : requestedTag);
            Voice best = null;
            int bestScore = Integer.MIN_VALUE;
            for (Voice voice : voices) {
                Locale voiceLocale = voice.getLocale();
                if (voiceLocale == null || !"ar".equalsIgnoreCase(voiceLocale.getLanguage())) continue;
                int gender = femaleGenderPreference(voice);
                if (gender <= 0) continue;
                int score = gender * 100;
                if (voiceLocale.toLanguageTag().equalsIgnoreCase(requested.toLanguageTag())) score += 40;
                if (!requested.getCountry().isEmpty()
                        && requested.getCountry().equalsIgnoreCase(voiceLocale.getCountry())) score += 24;
                if ("EG".equalsIgnoreCase(voiceLocale.getCountry())) score += 14;
                if ("SA".equalsIgnoreCase(voiceLocale.getCountry())) score += 12;
                if ("XA".equalsIgnoreCase(voiceLocale.getCountry())) score += 10;
                if (!voice.isNetworkConnectionRequired()) score += 3;
                score += Math.max(0, voice.getQuality());
                if (score > bestScore) { best=voice;bestScore=score; }
            }
            return best;
        } catch (Exception ignored) {
            return null;
        }
    }

    private Locale resolveArabicLocale(TextToSpeech engine, String requestedTag) {
        Locale requested = Locale.forLanguageTag(requestedTag == null ? "ar-EG" : requestedTag);
        Locale[] candidates = new Locale[] {requested,new Locale("ar","EG"),new Locale("ar","SA"),Locale.forLanguageTag("ar-XA"),new Locale("ar")};
        for (Locale candidate : candidates) {
            if (!"ar".equalsIgnoreCase(candidate.getLanguage())) continue;
            try {
                if (engine.isLanguageAvailable(candidate) >= TextToSpeech.LANG_AVAILABLE) {
                    engine.setLanguage(candidate);
                    return candidate;
                }
            } catch (Exception ignored) {}
        }
        return null;
    }

    private void synthesizeSceneAt(final TextToSpeech engine, final PluginCall call,
            final List<String> scenes, final JSArray clips, final Locale locale,
            final String voiceName, final String engineName, final String voiceGender, final int index) {
        if (index >= scenes.size()) {
            try {
                JSObject result = new JSObject();
                result.put("clips",clips);
                result.put("localeUsed",locale.toLanguageTag());
                result.put("voiceName",voiceName);
                result.put("voiceGender",voiceGender);
                result.put("enginePackage",engineName);
                engine.shutdown();
                call.resolve(result);
            } catch (Exception e) {
                engine.shutdown();
                call.reject("Could not return Android synthesized audio",e);
            }
            return;
        }
        final String text = scenes.get(index);
        if (text.isEmpty()) {
            try {
                JSObject empty = new JSObject();
                empty.put("base64","");
                empty.put("scene",index);
                clips.put(empty);
                synthesizeSceneAt(engine,call,scenes,clips,locale,voiceName,engineName,voiceGender,index+1);
            } catch (Exception e) {
                engine.shutdown();
                call.reject("Could not append an empty TTS scene",e);
            }
            return;
        }

        final String utteranceId = "wolf-tts-" + UUID.randomUUID();
        final File file = new File(getContext().getCacheDir(),utteranceId+".wav");
        final List<int[]> rangeMarks = Collections.synchronizedList(new ArrayList<>());
        final int[] sampleRateHz = new int[] {22050};
        engine.setOnUtteranceProgressListener(new UtteranceProgressListener() {
            @Override public void onStart(String id) {}
            @Override public void onBeginSynthesis(String id, int sampleRate, int audioFormat, int channelCount) {
                if (!utteranceId.equals(id)) return;
                if (sampleRate > 0) sampleRateHz[0] = sampleRate;
            }
            @Override public void onRangeStart(String id, int start, int end, int frame) {
                if (!utteranceId.equals(id) || start < 0 || end <= start || frame < 0) return;
                rangeMarks.add(new int[] {start, end, frame});
            }
            @Override public void onDone(String id) {
                if (!utteranceId.equals(id)) return;
                try {
                    byte[] data = readAll(file);
                    if (data.length < 44) throw new IOException("Android TTS returned an empty WAV");
                    JSObject clip = new JSObject();
                    clip.put("base64",Base64.encodeToString(data,Base64.NO_WRAP));
                    clip.put("scene",index);
                    clip.put("sampleRateHz",sampleRateHz[0]);
                    clip.put("textLength",text.length());
                    JSArray ranges = new JSArray();
                    synchronized (rangeMarks) {
                        for (int[] mark : rangeMarks) {
                            JSObject timing = new JSObject();
                            timing.put("start",mark[0]);
                            timing.put("end",mark[1]);
                            timing.put("frame",mark[2]);
                            ranges.put(timing);
                        }
                    }
                    clip.put("ranges",ranges);
                    clips.put(clip);
                    file.delete();
                    synthesizeSceneAt(engine,call,scenes,clips,locale,voiceName,engineName,voiceGender,index+1);
                } catch (Exception e) {
                    file.delete();engine.shutdown();
                    call.reject("Could not read Android synthesized WAV scene",e);
                }
            }
            @Override public void onError(String id) {
                if (!utteranceId.equals(id)) return;
                file.delete();engine.shutdown();
                call.reject("Android TTS failed on scene "+(index+1));
            }
        });
        try {
            int result = engine.synthesizeToFile(text,new Bundle(),file,utteranceId);
            if (result != TextToSpeech.SUCCESS) {
                file.delete();engine.shutdown();
                call.reject("Android TTS rejected scene "+(index+1));
            }
        } catch (Exception e) {
            file.delete();engine.shutdown();
            call.reject("Android TTS could not start synthesis",e);
        }
    }

    private byte[] readAll(File file) throws IOException {
        try (FileInputStream input=new FileInputStream(file);
             ByteArrayOutputStream output=new ByteArrayOutputStream()) {
            byte[] buffer=new byte[8192];
            int count;
            while ((count=input.read(buffer))!=-1) output.write(buffer,0,count);
            return output.toByteArray();
        }
    }
}
