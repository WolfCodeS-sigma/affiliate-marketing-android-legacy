package com.wolfcodes.affiliatemarketing;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

@CapacitorPlugin(name = "WolfSecureStore")
public class WolfSecureStorePlugin extends Plugin {
    private static final String PREFS = "wolf_secure_store_v1";
    private static final String KEY_ALIAS = "com.wolfcodes.affiliatemarketing.gemini.aes.v1";
    private static final int IV_LENGTH = 12;

    @PluginMethod
    public void set(PluginCall call) {
        String key=call.getString("key"), value=call.getString("value");
        if(key==null||key.trim().isEmpty()||value==null){call.reject("Both key and value are required");return;}
        try {
            Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE,getOrCreateKey());
            byte[] iv=cipher.getIV(), encrypted=cipher.doFinal(value.getBytes(StandardCharsets.UTF_8));
            ByteBuffer packed=ByteBuffer.allocate(iv.length+encrypted.length);packed.put(iv);packed.put(encrypted);
            prefs().edit().putString(key,Base64.encodeToString(packed.array(),Base64.NO_WRAP)).apply();
            call.resolve();
        } catch(Exception e){call.reject("Secure Keystore write failed",e);}
    }

    @PluginMethod
    public void get(PluginCall call) {
        String key=call.getString("key");
        if(key==null||key.trim().isEmpty()){call.reject("A key is required");return;}
        try {
            String encoded=prefs().getString(key,null);JSObject result=new JSObject();
            if(encoded==null){result.put("value",(String)null);call.resolve(result);return;}
            byte[] packed=Base64.decode(encoded,Base64.NO_WRAP);
            if(packed.length<=IV_LENGTH)throw new IllegalStateException("Stored value is truncated");
            byte[] iv=new byte[IV_LENGTH], encrypted=new byte[packed.length-IV_LENGTH];
            System.arraycopy(packed,0,iv,0,IV_LENGTH);System.arraycopy(packed,IV_LENGTH,encrypted,0,encrypted.length);
            Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE,getOrCreateKey(),new GCMParameterSpec(128,iv));
            result.put("value",new String(cipher.doFinal(encrypted),StandardCharsets.UTF_8));call.resolve(result);
        } catch(Exception e){call.reject("Secure Keystore read failed",e);}
    }

    @PluginMethod
    public void remove(PluginCall call) {
        String key=call.getString("key");
        if(key==null||key.trim().isEmpty()){call.reject("A key is required");return;}
        prefs().edit().remove(key).apply();call.resolve();
    }

    private SharedPreferences prefs(){return getContext().getSharedPreferences(PREFS,Context.MODE_PRIVATE);}
    private SecretKey getOrCreateKey() throws Exception {
        KeyStore ks=KeyStore.getInstance("AndroidKeyStore");ks.load(null);
        if(ks.containsAlias(KEY_ALIAS))return (SecretKey)ks.getKey(KEY_ALIAS,null);
        KeyGenerator gen=KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES,"AndroidKeyStore");
        KeyGenParameterSpec spec=new KeyGenParameterSpec.Builder(KEY_ALIAS,KeyProperties.PURPOSE_ENCRYPT|KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(256).setRandomizedEncryptionRequired(true).build();
        gen.init(spec);return gen.generateKey();
    }
}
