package de.vaitage.reelzept;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import java.security.KeyStore;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/** Legt Zugänge (Bring-Sitzung, Gemini-Schlüssel) verschlüsselt ab; der Schlüssel bleibt im Android-Schlüsselspeicher. */
final class Secret implements Bring.Store {
    private final SharedPreferences prefs;

    Secret(Context c, String name) { prefs = c.getSharedPreferences(name, Context.MODE_PRIVATE); }

    private static synchronized SecretKey key() throws Exception {
        KeyStore ks = KeyStore.getInstance("AndroidKeyStore");
        ks.load(null);
        SecretKey k = (SecretKey) ks.getKey("bring", null);
        if (k != null) return k;
        KeyGenerator g = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        g.init(new KeyGenParameterSpec.Builder("bring", KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build());
        return g.generateKey();
    }

    @Override
    public synchronized String get() {
        String s = prefs.getString("s", null);
        if (s == null) return null;
        try {
            String[] p = s.split(":");
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.DECRYPT_MODE, key(), new GCMParameterSpec(128, Base64.decode(p[0], Base64.NO_WRAP)));
            return new String(c.doFinal(Base64.decode(p[1], Base64.NO_WRAP)), "UTF-8");
        } catch (Exception e) {
            return null; // Schlüssel weg: neu anmelden
        }
    }

    @Override
    public synchronized void set(String json) {
        if (json == null) {
            prefs.edit().clear().commit();
            return;
        }
        try {
            Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
            c.init(Cipher.ENCRYPT_MODE, key());
            String iv = Base64.encodeToString(c.getIV(), Base64.NO_WRAP);
            prefs.edit().putString("s", iv + ":" + Base64.encodeToString(c.doFinal(json.getBytes("UTF-8")), Base64.NO_WRAP)).commit();
        } catch (Exception e) {
            throw new IllegalStateException("Der Zugang ließ sich nicht sicher speichern.", e);
        }
    }
}
