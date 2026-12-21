using System;
using System.IO;
using UnityEngine;

/// <summary>
/// Persistent save system (JSON in Application.persistentDataPath).
/// - Single source of truth for profile, coins, XP, stats, achievements and settings.
/// - Mirrors the selected car / player into the legacy PlayerPrefs keys that the existing race scene
///   (CityCarGameFlow, CityRaceFinish) already reads, so the race keeps using the garage selection.
/// - Writes atomically (temp file + replace) and keeps a .bak of the previous good save.
/// </summary>
public static class SaveManager
{
    private const string FileName = "city_car_racing_save.json";

    private static SaveData data;
    private static bool quitHooked;

    public static event Action Saved;

    public static string SavePath => Path.Combine(Application.persistentDataPath, FileName);

    public static SaveData Data
    {
        get
        {
            if (data == null) Load();
            return data;
        }
    }

    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.SubsystemRegistration)]
    private static void ResetStatics()
    {
        data = null;
        quitHooked = false;
        Saved = null;
    }

    public static void Load()
    {
        data = null;
        try
        {
            if (File.Exists(SavePath))
            {
                string json = File.ReadAllText(SavePath);
                data = JsonUtility.FromJson<SaveData>(json);
            }
        }
        catch (Exception e)
        {
            Debug.LogWarning("[SaveManager] Save file unreadable, starting fresh: " + e.Message);
            try { File.Copy(SavePath, SavePath + ".corrupt", true); } catch { /* best effort */ }
            data = null;
        }

        if (data == null)
        {
            data = new SaveData();
            MigrateFromLegacyPlayerPrefs(data);
        }

        Normalize(data);

        if (!quitHooked)
        {
            quitHooked = true;
            Application.quitting += OnQuitting;
        }
    }

    public static void Save()
    {
        if (data == null) return;
        try
        {
            Directory.CreateDirectory(Application.persistentDataPath);
            string json = JsonUtility.ToJson(data, true);
            string temp = SavePath + ".tmp";
            File.WriteAllText(temp, json);
            if (File.Exists(SavePath))
            {
                File.Copy(SavePath, SavePath + ".bak", true);
                File.Delete(SavePath);
            }
            File.Move(temp, SavePath);
        }
        catch (Exception e)
        {
            Debug.LogError("[SaveManager] Failed to write save: " + e.Message);
        }

        MirrorToLegacyPlayerPrefs();
        Saved?.Invoke();
    }

    private static void OnQuitting() { Save(); }

    // UI helpers

    public static void SetSelectedCar(int index)
    {
        Data.selectedCarIndex = Mathf.Clamp(index, 0, CarCatalog.Count - 1);
        Save();
    }

    public static void SetPlayer(int playerIndex, string customName, string effectiveName)
    {
        Data.selectedPlayerIndex = Mathf.Clamp(playerIndex, 0, CarCatalog.DriverNames.Length - 1);
        Data.customName = customName ?? string.Empty;
        Data.playerName = effectiveName;
        Save();
    }

    public static bool IsCarUnlocked(string carId)
    {
        return !string.IsNullOrEmpty(carId) && Data.unlockedCarIds.Contains(carId);
    }

    public static bool PurchaseCar(string carId, int cost)
    {
        SaveData d = Data;
        cost = Mathf.Max(0, cost);
        if (d.unlockedCarIds.Contains(carId)) return true;
        if (d.coins < cost) return false;
        d.coins -= cost;
        d.unlockedCarIds.Add(carId);
        Save();
        return true;
    }

    public static int GetPerformanceLevel(string carId)
    {
        CarUpgradeRecord record = Data.carUpgrades.Find(x => x != null && x.carId == carId);
        return record != null ? Mathf.Clamp(record.performanceLevel, 0, 5) : 0;
    }

    public static bool UpgradeCar(string carId, int cost)
    {
        SaveData d = Data;
        if (!d.unlockedCarIds.Contains(carId)) return false;
        CarUpgradeRecord record = d.carUpgrades.Find(x => x != null && x.carId == carId);
        if (record != null && record.performanceLevel >= 5) return false;
        if (d.coins < cost) return false;
        d.coins -= Mathf.Max(0, cost);
        if (record == null)
        {
            record = new CarUpgradeRecord { carId = carId, performanceLevel = 0 };
            d.carUpgrades.Add(record);
        }
        record.performanceLevel = Mathf.Min(5, record.performanceLevel + 1);
        Save();
        return true;
    }

    public static int AchievementReward(string id)
    {
        switch (id)
        {
            case "first_race": return 100;
            case "first_win": return 250;
            case "five_races": return 300;
            case "car_collector": return 500;
            default: return 0;
        }
    }

    public static bool ClaimAchievement(string id)
    {
        SaveData d = Data;
        AchievementProgress item = d.achievements.Find(x => x != null && x.id == id);
        if (item == null || !item.unlocked || item.rewardClaimed) return false;
        item.rewardClaimed = true;
        d.coins += AchievementReward(id);
        d.xp += AchievementReward(id) / 2;
        Save();
        return true;
    }

    public static bool RecordRace(int position, float raceTime, int laps, string carName, string opponents, int coins, int xp, float topSpeedKmh)
    {
        SaveData d = Data;
        string raceId = Guid.NewGuid().ToString("N");
        if (d.claimedRaceIds.Contains(raceId)) return false;
        d.claimedRaceIds.Add(raceId);
        position = Mathf.Clamp(position, 1, 4);
        d.stats.totalRaces++;
        if (position == 1) d.stats.wins++; else d.stats.losses++;
        if (position <= 3) d.stats.podiums++;
        if (d.stats.bestRaceTime <= 0f || raceTime < d.stats.bestRaceTime) d.stats.bestRaceTime = Mathf.Max(0f, raceTime);
        d.stats.topSpeedKmh = Mathf.Max(d.stats.topSpeedKmh, topSpeedKmh);
        d.coins += Mathf.Max(0, coins);
        d.xp += Mathf.Max(0, xp);

        d.recentRaces.Insert(0, new RaceRecord
        {
            raceId = raceId,
            playerName = d.playerName,
            position = position,
            raceTime = Mathf.Max(0f, raceTime),
            lapsCompleted = Mathf.Clamp(laps, 0, 4),
            coinsAwarded = Mathf.Max(0, coins),
            xpAwarded = Mathf.Max(0, xp),
            carName = carName ?? string.Empty,
            opponents = opponents ?? string.Empty,
            dateUtc = DateTime.UtcNow.ToString("o")
        });
        if (d.recentRaces.Count > 20) d.recentRaces.RemoveRange(20, d.recentRaces.Count - 20);

        UpdateAchievement(d, "first_race", d.stats.totalRaces, 1);
        UpdateAchievement(d, "first_win", d.stats.wins, 1);
        UpdateAchievement(d, "five_races", d.stats.totalRaces, 5);
        UpdateAchievement(d, "car_collector", d.unlockedCarIds.Count, CarCatalog.Count);
        Save();
        return true;
    }

    private static void UpdateAchievement(SaveData d, string id, float value, float target)
    {
        AchievementProgress item = d.achievements.Find(x => x != null && x.id == id);
        if (item == null)
        {
            item = new AchievementProgress { id = id };
            d.achievements.Add(item);
        }
        item.progress = Mathf.Max(item.progress, value);
        item.unlocked = item.progress >= target;
    }

    private static void EnsureAchievement(SaveData d, string id)
    {
        if (!d.achievements.Exists(x => x != null && x.id == id))
            d.achievements.Add(new AchievementProgress { id = id });
    }

public static int Level => LevelFromXp(Data.xp);

    public static int LevelFromXp(int xp)
    {
        return 1 + Mathf.FloorToInt(Mathf.Sqrt(Mathf.Max(0, xp) / 100f));
    }

    public static int XpForLevel(int level)
    {
        int l = Mathf.Max(1, level) - 1;
        return 100 * l * l;
    }

    /// <summary>0..1 progress through the current level.</summary>
    public static float LevelProgress01
    {
        get
        {
            int lvl = Level;
            int a = XpForLevel(lvl);
            int b = XpForLevel(lvl + 1);
            return Mathf.Clamp01((Data.xp - a) / (float)Mathf.Max(1, b - a));
        }
    }

    public static float WinPercentage
    {
        get
        {
            var s = Data.stats;
            return s.totalRaces <= 0 ? 0f : 100f * s.wins / s.totalRaces;
        }
    }

    public static void DeleteSaveFile()
    {
        try
        {
            if (File.Exists(SavePath)) File.Delete(SavePath);
            if (File.Exists(SavePath + ".bak")) File.Delete(SavePath + ".bak");
        }
        catch (Exception e) { Debug.LogWarning("[SaveManager] " + e.Message); }
        data = null;
    }

    // Internal helpers

    private static void Normalize(SaveData d)
    {
        if (d.stats == null) d.stats = new PlayerStats();
        if (d.settings == null) d.settings = new SettingsData();
        if (d.recentRaces == null) d.recentRaces = new System.Collections.Generic.List<RaceRecord>();
        if (d.claimedRaceIds == null) d.claimedRaceIds = new System.Collections.Generic.List<string>();
        if (d.achievements == null) d.achievements = new System.Collections.Generic.List<AchievementProgress>();
        if (d.unlockedCarIds == null || d.unlockedCarIds.Count == 0)
            d.unlockedCarIds = new System.Collections.Generic.List<string> { "Fury", "Diesel", "Lagoon", "Zegato" };
        if (d.carUpgrades == null) d.carUpgrades = new System.Collections.Generic.List<CarUpgradeRecord>();
        EnsureAchievement(d, "first_race");
        EnsureAchievement(d, "first_win");
        EnsureAchievement(d, "five_races");
        EnsureAchievement(d, "car_collector");
        
d.selectedCarIndex = Mathf.Clamp(d.selectedCarIndex, 0, CarCatalog.Count - 1);
        d.selectedPlayerIndex = Mathf.Clamp(d.selectedPlayerIndex, 0, CarCatalog.DriverNames.Length - 1);
        d.coins = Mathf.Max(0, d.coins);
        d.xp = Mathf.Max(0, d.xp);
        d.settings.musicVolume = Mathf.Clamp01(d.settings.musicVolume);
        d.settings.sfxVolume = Mathf.Clamp01(d.settings.sfxVolume);
        d.settings.cameraSensitivity = Mathf.Clamp(d.settings.cameraSensitivity, 0.25f, 2f);
        if (d.settings.qualityLevel >= QualitySettings.names.Length) d.settings.qualityLevel = -1;
        if (string.IsNullOrWhiteSpace(d.playerName)) d.playerName = CarCatalog.DriverNames[d.selectedPlayerIndex];
    }

    private static void MigrateFromLegacyPlayerPrefs(SaveData d)
    {
        // First launch after the upgrade: keep whatever the old flow had stored.
        d.selectedCarIndex = PlayerPrefs.GetInt("SelectedCarIndex", 0);
        d.selectedPlayerIndex = PlayerPrefs.GetInt("SelectedDriverIndex", 0);
        d.customName = PlayerPrefs.GetString("CustomPlayerName", string.Empty);
        string stored = PlayerPrefs.GetString("PlayerName", string.Empty);
        if (!string.IsNullOrWhiteSpace(stored)) d.playerName = stored;
    }

    private static void MirrorToLegacyPlayerPrefs()
    {
        // Existing race code reads these keys; keep them in sync with the save file.
        PlayerPrefs.SetInt("SelectedCarIndex", data.selectedCarIndex);
        PlayerPrefs.SetInt("SelectedDriverIndex", data.selectedPlayerIndex);
        PlayerPrefs.SetString("CustomPlayerName", data.customName ?? string.Empty);
        PlayerPrefs.SetString("PlayerName", data.playerName ?? string.Empty);
        PlayerPrefs.Save();
    }
}
