using System;
using System.Collections.Generic;

/// <summary>
/// Serializable save-game model. Persisted as JSON by SaveManager.
/// Phase 2 foundation: later phases (player selection, results, profile, achievements) read and write these fields.
/// </summary>
[Serializable]
public class RaceRecord
{
    public string raceId;        // unique per race; used to stop the same race paying out twice
    public string playerName;
    public int position;         // 1..4
    public float raceTime;       // seconds
    public int lapsCompleted;
    public int coinsAwarded;
    public int xpAwarded;
    public string opponents;
public string carName;
    public string dateUtc;
}

[Serializable]
public class AchievementProgress
{
    public string id;
    public float progress;       // current value toward the target
    public bool unlocked;
    public bool rewardClaimed;
}

[Serializable]
public class CarUpgradeRecord
{
    public string carId;
    public int performanceLevel;
}

[Serializable]
public class PlayerStats
{
    public int totalRaces;
    public int wins;
    public int losses;
    public int podiums;
    public float bestRaceTime;   // seconds, 0 = no race finished yet
    public float topSpeedKmh;
}

[Serializable]
public class SettingsData
{
    public float musicVolume = 0.6f;
    public float sfxVolume = 0.8f;
    public int qualityLevel = -1;         // -1 = leave the project default
    public bool vibrationEnabled = true;
public float cameraSensitivity = 1f;  // 0.25 .. 2.0
}

[Serializable]
public class SaveData
{
    public int version = 1;

    // Identity
    public string playerName = "Krishna Patil";
    public int selectedPlayerIndex = 0;
    public string customName = string.Empty;

    // Garage
    public List<string> unlockedCarIds = new List<string> { "Fury", "Diesel", "Lagoon", "Zegato" };
    public int selectedCarIndex = 0;
    public List<CarUpgradeRecord> carUpgrades = new List<CarUpgradeRecord>();

    // Progression
    public int coins = 1000;
    public int xp = 0;
    public PlayerStats stats = new PlayerStats();
    public List<RaceRecord> recentRaces = new List<RaceRecord>();
    public List<string> claimedRaceIds = new List<string>();
    public List<AchievementProgress> achievements = new List<AchievementProgress>();

    // Settings
    public SettingsData settings = new SettingsData();
}
