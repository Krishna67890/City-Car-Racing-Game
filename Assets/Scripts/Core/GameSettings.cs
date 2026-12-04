using UnityEngine;

/// <summary>
/// Applies saved settings to the running game. Call GameSettings.Apply() once at scene start (the garage does)
/// and again whenever a setting changes. Other systems (race camera, audio) read the values through here.
/// </summary>
public static class GameSettings
{
    public static float CameraSensitivity => SaveManager.Data.settings.cameraSensitivity;
    public static float MusicVolume => SaveManager.Data.settings.musicVolume;
    public static float SfxVolume => SaveManager.Data.settings.sfxVolume;

    public static void Apply()
    {
        var s = SaveManager.Data.settings;

        if (s.qualityLevel >= 0 && s.qualityLevel < QualitySettings.names.Length &&
            QualitySettings.GetQualityLevel() != s.qualityLevel)
        {
            QualitySettings.SetQualityLevel(s.qualityLevel, true);
        }

        if (AudioManager.Instance != null) AudioManager.Instance.ApplySettings();
    }

    public static int CurrentQualityLevel
    {
        get
        {
            int q = SaveManager.Data.settings.qualityLevel;
            return q >= 0 && q < QualitySettings.names.Length ? q : QualitySettings.GetQualityLevel();
        }
    }

    /// <summary>Volume / sensitivity setters apply live and are written to disk by Commit() (called when the settings screen closes).</summary>
    public static void Commit() { SaveManager.Save(); }

    public static void SetQualityLevel(int level)
    {
        level = Mathf.Clamp(level, 0, QualitySettings.names.Length - 1);
        SaveManager.Data.settings.qualityLevel = level;
        Apply();
        SaveManager.Save();
    }

    public static void SetMusicVolume(float v)
    {
        SaveManager.Data.settings.musicVolume = Mathf.Clamp01(v);
        Apply();
    }

    public static void SetSfxVolume(float v)
    {
        SaveManager.Data.settings.sfxVolume = Mathf.Clamp01(v);
        Apply();
    }

    public static void SetCameraSensitivity(float v)
    {
        SaveManager.Data.settings.cameraSensitivity = Mathf.Clamp(v, 0.25f, 2f);
    }
}
