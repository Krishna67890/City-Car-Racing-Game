using UnityEngine;

public enum UiSound { Hover, Click, Confirm, Back, Error }

/// <summary>
/// Persistent audio hub for menu music and UI sound effects. Volumes come from the saved settings.
/// No music/UI sound assets exist in the project yet, so the clips are synthesised at start-up
/// (a soft ambient pad and short UI blips). Drop real clips into the public fields to override them.
/// </summary>
public class AudioManager : MonoBehaviour
{
    public static AudioManager Instance { get; private set; }

    [Header("Optional overrides (leave empty to use the generated clips)")]
    public AudioClip musicOverride;

    private AudioSource musicSource;
    private AudioSource sfxSource;
    private AudioClip hoverClip, clickClip, confirmClip, backClip, errorClip, musicClip;

    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.SubsystemRegistration)]
    private static void ResetStatics() { Instance = null; }

    public static AudioManager Ensure()
    {
        if (Instance != null) return Instance;
        var go = new GameObject("AudioManager");
        Instance = go.AddComponent<AudioManager>();
        return Instance;
    }

    public static void Play(UiSound sound)
    {
        Ensure().PlayInternal(sound);
    }

    private void Awake()
    {
        if (Instance != null && Instance != this) { Destroy(gameObject); return; }
        Instance = this;
        DontDestroyOnLoad(gameObject);

        musicSource = gameObject.AddComponent<AudioSource>();
        musicSource.loop = true;
        musicSource.playOnAwake = false;
        musicSource.spatialBlend = 0f;

        sfxSource = gameObject.AddComponent<AudioSource>();
        sfxSource.playOnAwake = false;
        sfxSource.spatialBlend = 0f;

        hoverClip = Blip("ui_hover", new[] { 1320f }, 0.05f, 0.25f);
        clickClip = Blip("ui_click", new[] { 880f, 1760f }, 0.09f, 0.45f);
        confirmClip = Sequence("ui_confirm", new[] { 660f, 990f }, 0.09f, 0.5f);
        backClip = Sequence("ui_back", new[] { 600f, 420f }, 0.07f, 0.4f);
        errorClip = Sequence("ui_error", new[] { 220f, 180f }, 0.11f, 0.5f);
        musicClip = musicOverride != null ? musicOverride : BuildAmbientPad();

        musicSource.clip = musicClip;
        ApplySettings();
        musicSource.Play();
    }

    /// <summary>Re-read the saved music / sfx volumes.</summary>
    public void ApplySettings()
    {
        var s = SaveManager.Data.settings;
        if (musicSource != null) musicSource.volume = s.musicVolume;
        if (sfxSource != null) sfxSource.volume = s.sfxVolume;
    }

    private void PlayInternal(UiSound sound)
    {
        if (sfxSource == null) return;
        AudioClip clip = null;
        switch (sound)
        {
            case UiSound.Hover: clip = hoverClip; break;
            case UiSound.Click: clip = clickClip; break;
            case UiSound.Confirm: clip = confirmClip; break;
            case UiSound.Back: clip = backClip; break;
            case UiSound.Error: clip = errorClip; break;
        }
        if (clip != null) sfxSource.PlayOneShot(clip, 1f);
    }

    // Tone generation helpers

    private static AudioClip Blip(string name, float[] freqs, float duration, float amplitude)
    {
        const int rate = 44100;
        int n = Mathf.CeilToInt(rate * duration);
        var data = new float[n];
        for (int i = 0; i < n; i++)
        {
            float t = i / (float)rate;
            float env = Mathf.Min(1f, t / 0.004f) * Mathf.Pow(1f - t / duration, 2.2f);
            float s = 0f;
            for (int f = 0; f < freqs.Length; f++) s += Mathf.Sin(2f * Mathf.PI * freqs[f] * t) / (f + 1);
            data[i] = s * amplitude * env * 0.6f;
        }
        var clip = AudioClip.Create(name, n, 1, rate, false);
        clip.SetData(data, 0);
        return clip;
    }

    private static AudioClip Sequence(string name, float[] notes, float noteLength, float amplitude)
    {
        const int rate = 44100;
        int perNote = Mathf.CeilToInt(rate * noteLength);
        var data = new float[perNote * notes.Length];
        for (int k = 0; k < notes.Length; k++)
        {
            for (int i = 0; i < perNote; i++)
            {
                float t = i / (float)rate;
                float env = Mathf.Min(1f, t / 0.004f) * Mathf.Pow(1f - t / noteLength, 1.8f);
                data[k * perNote + i] = Mathf.Sin(2f * Mathf.PI * notes[k] * t) * amplitude * env * 0.6f;
            }
        }
        var clip = AudioClip.Create(name, data.Length, 1, rate, false);
        clip.SetData(data, 0);
        return clip;
    }

    private static AudioClip BuildAmbientPad()
    {
        const int rate = 22050;
        const float chordSeconds = 4f;
        float[][] chords =
        {
            new[] { 110.00f, 130.81f, 164.81f, 220.00f }, // Am
            new[] {  87.31f, 110.00f, 130.81f, 174.61f }, // F
            new[] { 130.81f, 164.81f, 196.00f, 261.63f }, // C
            new[] {  98.00f, 123.47f, 146.83f, 196.00f }, // G
        };

        int total = Mathf.RoundToInt(rate * chordSeconds * chords.Length);
        var data = new float[total];
        int window = Mathf.RoundToInt(rate * (chordSeconds + 1.5f));
        int lead = Mathf.RoundToInt(rate * 0.75f);

        for (int c = 0; c < chords.Length; c++)
        {
            int start = Mathf.RoundToInt(rate * chordSeconds * c) - lead;
            for (int nIdx = 0; nIdx < chords[c].Length; nIdx++)
            {
                float f = chords[c][nIdx];
                float detune = 1f + (nIdx % 2 == 0 ? 0.002f : -0.002f);
                for (int i = 0; i < window; i++)
                {
                    float t = i / (float)rate;
                    float x = i / (float)window;
                    float env = Mathf.Sin(Mathf.PI * x);
                    env *= env;
                    float tone = Mathf.Sin(2f * Mathf.PI * f * detune * t) + 0.25f * Mathf.Sin(4f * Mathf.PI * f * t);
                    int idx = ((start + i) % total + total) % total; // wrap so the loop is seamless
                    data[idx] += tone * env * 0.05f;
                }
            }
        }

        float peak = 0.0001f;
        for (int i = 0; i < total; i++) peak = Mathf.Max(peak, Mathf.Abs(data[i]));
        float gain = 0.55f / peak;
        for (int i = 0; i < total; i++) data[i] *= gain;

        var clip = AudioClip.Create("menu_ambient_pad", total, 1, rate, false);
        clip.SetData(data, 0);
        return clip;
    }
}
