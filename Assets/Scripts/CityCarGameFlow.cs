using System.Collections.Generic;
using UnityEngine;
using UnityEngine.SceneManagement;

public class CityCarGameFlow : MonoBehaviour
{
    private enum ScreenMode { MainMenu, PlayerSelection, Garage, Profile, Achievements, Collection, AboutUs, Settings, HowToPlay, ExitConfirm, Race, Pause, Results }
    private static readonly string[] CarNames = { "Fury", "Diesel", "Lagoon", "Zegato", "Megan", "Thunder", "Stranger", "Caravan" };
    private static readonly string[] Drivers = { "Krishna Patil", "Krutika Sonawne", "Girish Sonar", "Arti Shinde" };
    private static readonly float[] SpeedStats = { 95, 88, 90, 92, 75, 96, 89, 75 };
    private static readonly float[] AccelStats = { 91, 86, 89, 90, 75, 96, 88, 70 };
    private static readonly float[] HandlingStats = { 90, 85, 88, 91, 70, 87, 89, 72 };
    private static readonly float[] BrakeStats = { 85, 90, 88, 87, 95, 85, 89, 95 };

    private ScreenMode mode;
    private int selectedCar;
    private int selectedDriver;
    private string customPlayerName = string.Empty;
    private GameObject preview;
    private PlayerCarControler player;
    private Rigidbody playerBody;
    private CityRaceFinish finish;
    private Camera sceneCamera;
    private float previewZoom = 1f;
    private float lastMouseX;
    private ScreenMode modeBeforeSettings = ScreenMode.MainMenu;

    private float masterVolume = 0.8f;
    private float nextRankUpdate;
    private float courseProgress;
    private bool raceRecorded;
    private float highestSpeedKmh;
private int currentPosition = 1;
    private Vector2 aboutScroll;
    private AboutUsCanvasController aboutUsController;

    private GUIStyle titleStyle, headingStyle, bodyStyle, smallStyle, buttonStyle;
    private readonly List<Vector3[]> paths = new List<Vector3[]>();
    private OpponentCarWaypoints[] cachedRacers;
    private OpponentCar[] cachedOpponentCars;
    private string[] cachedOpponentNames;
    private Timer cachedTimer;

    private bool IsRaceScene => SceneManager.GetActiveScene().name != "Garage";

private void Awake()
    {
        Time.timeScale = 1f;
        selectedCar = Mathf.Clamp(SaveManager.Data.selectedCarIndex, 0, CarNames.Length - 1);
        selectedDriver = Mathf.Clamp(SaveManager.Data.selectedPlayerIndex, 0, Drivers.Length - 1);
        customPlayerName = SaveManager.Data.customName ?? string.Empty;
        masterVolume = SaveManager.Data.settings.musicVolume;
        AudioManager.Ensure();
        GameSettings.Apply();
        sceneCamera = GetComponent<Camera>();
        if (sceneCamera == null) sceneCamera = Camera.main;
        if (IsRaceScene)
        {
            mode = ScreenMode.Race;
            SetupRaceScene();
        }
        else
        {
            mode = ScreenMode.Garage;
            PlayerPrefs.SetInt("OpenGarageOnLoad", 0);
            SetupGaragePreview();
        }
    }

    private void Start()
    {
        if (IsRaceScene) return;
        PlayerPrefs.SetInt("OpenGarageOnLoad", 0);
    }

private void Update()
    {
        if (preview != null && (mode == ScreenMode.Garage || mode == ScreenMode.PlayerSelection || mode == ScreenMode.Collection))
        {
            if (Input.GetMouseButtonDown(0)) lastMouseX = Input.mousePosition.x;
            if (Input.GetMouseButton(0))
            {
                float delta = Input.mousePosition.x - lastMouseX;
                preview.transform.Rotate(Vector3.up, delta * 0.55f, Space.World);
                lastMouseX = Input.mousePosition.x;
            }
            else preview.transform.Rotate(Vector3.up, 10f * Time.unscaledDeltaTime, Space.World);

            if (Input.mouseScrollDelta.y != 0f)
            {
                previewZoom = Mathf.Clamp(previewZoom - Input.mouseScrollDelta.y * 0.08f, 0.7f, 1.6f);
                preview.transform.localScale = Vector3.one * (1.25f * previewZoom);
            }
        }

        if (mode == ScreenMode.Settings && modeBeforeSettings == ScreenMode.Pause)
        {
            if (Input.GetKeyDown(KeyCode.Escape)) mode = ScreenMode.Pause;
            return;
        }

        if (mode != ScreenMode.Race && mode != ScreenMode.Pause) return;
        if (playerBody != null) highestSpeedKmh = Mathf.Max(highestSpeedKmh, playerBody.linearVelocity.magnitude * 3.6f);
        if (finish == null) finish = FindFirstObjectByType<CityRaceFinish>();
        if (finish != null && finish.RaceFinished)
        {
            if (mode != ScreenMode.Results)
            {
                mode = ScreenMode.Results;
                RecordRaceResults();
            }
            return;
        }

        if (Input.GetKeyDown(KeyCode.Escape))
        {
            if (mode == ScreenMode.Pause) ResumeRace();
            else PauseRace();
        }

        if (Time.unscaledTime >= nextRankUpdate)
        {
            nextRankUpdate = Time.unscaledTime + 0.2f;
            UpdateRacePosition();
        }
    }

private void SetupGaragePreview()
    {
        GameObject prefab = Resources.Load<GameObject>("CityCars/" + CarNames[selectedCar]);
        if (prefab == null) return;
        Vector3 position = sceneCamera != null ? sceneCamera.transform.position + sceneCamera.transform.forward * 9f : new Vector3(0f, 0f, 2f);
        position.y = 0f;
        preview = CreateVisualOnlyCar(prefab, "GaragePreview_" + CarNames[selectedCar]);
        preview.transform.position = position;
        preview.transform.rotation = Quaternion.identity;
        preview.transform.localScale = Vector3.one * 1.25f;
        previewZoom = 1f;
    }

private void SelectCar(int step)
    {
        int candidate = selectedCar;
        for (int i = 0; i < CarNames.Length; i++)
        {
            candidate = (candidate + step + CarNames.Length) % CarNames.Length;
            if (SaveManager.IsCarUnlocked(CarNames[candidate]))
            {
                selectedCar = candidate;
                break;
            }
        }
        SaveManager.SetSelectedCar(selectedCar);
        if (preview != null) Destroy(preview);
        SetupGaragePreview();
    }

private void SelectCollectionCar(int step)
{
    selectedCar = (selectedCar + step + CarNames.Length) % CarNames.Length;
    if (preview != null) Destroy(preview);
    SetupGaragePreview();
}

private void SelectCarByIndex(int index)
{
    if (!SaveManager.IsCarUnlocked(CarNames[index])) return;
    selectedCar = index;
    SaveManager.SetSelectedCar(index);
    if (preview != null) Destroy(preview);
    SetupGaragePreview();
}

private void StartTrialRace()
    {
        string playerName = string.IsNullOrWhiteSpace(customPlayerName) ? Drivers[selectedDriver] : customPlayerName.Trim();
        if (!SaveManager.IsCarUnlocked(CarNames[selectedCar])) selectedCar = 0;
        SaveManager.SetSelectedCar(selectedCar);
        SaveManager.SetPlayer(selectedDriver, customPlayerName, playerName);
        PlayerPrefs.SetString("PlayerName", playerName);
        PlayerPrefs.SetString("CustomPlayerName", customPlayerName);
        PlayerPrefs.SetInt("SelectedDriverIndex", selectedDriver);
        PlayerPrefs.SetInt("SelectedCarIndex", selectedCar);
        PlayerPrefs.SetInt("OpenGarageOnLoad", 0);
        PlayerPrefs.Save();
        raceRecorded = false;
        highestSpeedKmh = 0f;
        Time.timeScale = 1f;
        SceneManager.LoadScene("scene_day");
    }

private void SetupRaceScene()
    {
        player = FindFirstObjectByType<PlayerCarControler>();
        if (player != null)
        {
            playerBody = player.GetComponent<Rigidbody>();
            if (player.GetComponent<VehicleAudioController>() == null) player.gameObject.AddComponent<VehicleAudioController>();

            GameObject prefab = Resources.Load<GameObject>("CityCars/" + CarNames[selectedCar]);
            Transform body = player.transform.Find("Body");
            if (body != null)
                foreach (Renderer renderer in body.GetComponentsInChildren<Renderer>(true)) renderer.enabled = false;
            if (prefab != null)
            {
                GameObject visual = CreateVisualOnlyCar(prefab, "SelectedCarVisual_" + CarNames[selectedCar]);
                visual.transform.SetParent(player.transform, false);
                visual.transform.localPosition = Vector3.zero;
                visual.transform.localRotation = Quaternion.identity;
                visual.transform.localScale = Vector3.one;
            }

            int upgradeLevel = SaveManager.GetPerformanceLevel(CarNames[selectedCar]);
            player.accelerationForce = Mathf.Lerp(240f, 390f, AccelStats[selectedCar] / 100f) + upgradeLevel * 25f;
            player.wheelsTorque = Mathf.Lerp(24f, 38f, HandlingStats[selectedCar] / 100f) + upgradeLevel * 1.5f;
            player.breakingForce = Mathf.Lerp(2600f, 4200f, BrakeStats[selectedCar] / 100f) + upgradeLevel * 150f;
            player.maxSpeedKmh = Mathf.Lerp(150f, 225f, SpeedStats[selectedCar] / 100f) + upgradeLevel * 4f;
            player.grip = Mathf.Lerp(0.82f, 1.18f, HandlingStats[selectedCar] / 100f);
            player.steeringResponse = Mathf.Lerp(90f, 140f, HandlingStats[selectedCar] / 100f);
        }

        finish = FindFirstObjectByType<CityRaceFinish>();
        cachedTimer = FindFirstObjectByType<Timer>();
        if (cachedTimer != null && player != null) cachedTimer.playerCarController = player;

        cachedRacers = FindObjectsOfType<OpponentCarWaypoints>(true);
        cachedOpponentCars = new OpponentCar[cachedRacers.Length];
        cachedOpponentNames = OpponentDriverNames();
        for (int rIdx = 0; rIdx < cachedRacers.Length; rIdx++)
        {
            OpponentCarWaypoints racer = cachedRacers[rIdx];
            if (racer == null) continue;
            if (racer.OpponentCar != null)
            {
                cachedOpponentCars[rIdx] = racer.OpponentCar.GetComponent<OpponentCar>();
                racer.OpponentCar.breakSpeed = 3.5f;
                if (racer.OpponentCar.GetComponent<VehicleAudioController>() == null)
                    racer.OpponentCar.gameObject.AddComponent<VehicleAudioController>();
            }
            Waypoint start = racer.currentWaypoint;
            if (start == null) continue;
            var points = new List<Vector3>();
            var visited = new HashSet<Waypoint>();
            Waypoint node = start;
            while (node != null && visited.Add(node) && points.Count < 512)
            {
                points.Add(node.transform.position);
                node = node.nextWaypoint;
            }
            if (points.Count >= 2) paths.Add(points.ToArray());
        }

        if (finish != null && player != null && paths.Count > 0)
        {
            Vector3[] route = paths[0];
            float nearest = float.MaxValue;
            foreach (Vector3[] candidate in paths)
            {
                foreach (Vector3 point in candidate)
                {
                    float distance = (point - player.transform.position).sqrMagnitude;
                    if (distance < nearest) { nearest = distance; route = candidate; }
                }
            }
            finish.ConfigureCheckpoints(route);
        }
    }

private void UpdateRacePosition()
    {
        if (player == null || cachedRacers == null) return;
        courseProgress = Progress(player.transform.position);
        float playerScore = (finish != null ? finish.PlayerLapsCompleted : 0) + courseProgress;
        currentPosition = 1;
        for (int i = 0; i < cachedRacers.Length; i++)
        {
            OpponentCarWaypoints racer = cachedRacers[i];
            if (racer == null || racer.OpponentCar == null) continue;
            OpponentCar car = cachedOpponentCars != null && i < cachedOpponentCars.Length ? cachedOpponentCars[i] : null;
            float score = (finish != null && car != null ? finish.GetOpponentLapsCompleted(car) : 0) + Progress(racer.OpponentCar.transform.position);
            if (score > playerScore + 0.005f) currentPosition++;
        }
        currentPosition = Mathf.Clamp(currentPosition, 1, 4);
    }

    private float Progress(Vector3 position)
    {
        float best = 0f;
        float bestDistance = float.MaxValue;
        foreach (Vector3[] path in paths)
        {
            float total = 0f;
            for (int i = 1; i < path.Length; i++) total += Vector3.Distance(path[i - 1], path[i]);
            if (total <= 0.001f) continue;

            float walked = 0f;
            for (int i = 1; i < path.Length; i++)
            {
                Vector3 a = path[i - 1];
                Vector3 segment = path[i] - a;
                float length = segment.magnitude;
                if (length <= 0.001f) continue;
                float t = Mathf.Clamp01(Vector3.Dot(position - a, segment) / (length * length));
                float distance = Vector3.Distance(position, a + segment * t);
                if (distance < bestDistance)
                {
                    bestDistance = distance;
                    best = (walked + length * t) / total;
                }
                walked += length;
            }
        }
        return best;
    }

    private void OpenSettings()
    {
        modeBeforeSettings = mode;
        mode = ScreenMode.Settings;
    }

    private void CloseSettings()
    {
        mode = modeBeforeSettings;
    }

    private void PauseRace()
    {
        mode = ScreenMode.Pause;
        Time.timeScale = 0f;
    }

    private void ResumeRace()
    {
        Time.timeScale = 1f;
        mode = ScreenMode.Race;
    }

    private void RestartRace()
    {
        Time.timeScale = 1f;
        SceneManager.LoadScene(SceneManager.GetActiveScene().name);
    }

    private void GoToGarage()
    {
        Time.timeScale = 1f;
        PlayerPrefs.SetInt("OpenGarageOnLoad", 1);
        SceneManager.LoadScene("Garage");
    }

    private void GoToMainMenu()
    {
        SaveManager.Load();
        GameSettings.Apply();
        AudioManager.Ensure();
Time.timeScale = 1f;
        PlayerPrefs.SetInt("OpenGarageOnLoad", 0);
        SceneManager.LoadScene("Garage");
    }

private void OnGUI()
    {
        EnsureStyles();
        if (mode == ScreenMode.Race) DrawRaceHud();
        else if (mode == ScreenMode.Pause) DrawPause();
        else if (mode == ScreenMode.Results) DrawResults();
        else if (mode == ScreenMode.AboutUs)
        {
            if (aboutUsController == null || !aboutUsController.IsOpen) OpenAboutUsPage();
        }
        else DrawMenu();
    }

    private void OpenAboutUsPage()
    {
        if (aboutUsController == null)
        {
            aboutUsController = AboutUsCanvasController.Create(() =>
            {
                mode = ScreenMode.Garage;
            });
        }
        mode = ScreenMode.AboutUs;
        aboutUsController.Open();
    }

    private void DrawAboutPage()
    {
        float width = Mathf.Min(1020f, Screen.width - 28f);
        float height = Mathf.Min(860f, Screen.height - 28f);
        Rect panel = new Rect((Screen.width - width) * 0.5f, (Screen.height - height) * 0.5f, width, height);
        GUI.color = new Color(0.015f, 0.028f, 0.045f, 0.88f);
        GUI.DrawTexture(new Rect(0, 0, Screen.width, Screen.height), Texture2D.whiteTexture);
        GUI.color = new Color(0.035f, 0.055f, 0.078f, 0.98f);
        GUI.Box(panel, GUIContent.none);
        GUI.color = new Color(0.96f, 0.25f, 0.08f, 1f);
        GUI.DrawTexture(new Rect(panel.x, panel.y, panel.width, 5f), Texture2D.whiteTexture);
        float stripeX = panel.x + Mathf.PingPong(Time.unscaledTime * 180f, Mathf.Max(1f, panel.width - 110f));
        GUI.color = new Color(1f, 0.68f, 0.22f, 0.8f);
        GUI.DrawTexture(new Rect(stripeX, panel.y, 110f, 5f), Texture2D.whiteTexture);
        GUI.color = Color.white;

        GUIStyle title = new GUIStyle(titleStyle) { fontSize = Mathf.Clamp(Mathf.RoundToInt(Screen.height * 0.055f), 25, 42), alignment = TextAnchor.MiddleLeft };
        GUIStyle subhead = new GUIStyle(headingStyle) { fontSize = 20, alignment = TextAnchor.MiddleLeft };
        GUIStyle copy = new GUIStyle(bodyStyle) { fontSize = Mathf.Clamp(Mathf.RoundToInt(Screen.height * 0.023f), 14, 18), wordWrap = true };
        GUIStyle muted = new GUIStyle(smallStyle) { fontSize = 13, wordWrap = true };
        float pad = Mathf.Clamp(width * 0.055f, 18f, 54f);
        GUILayout.BeginArea(new Rect(panel.x + pad, panel.y + 22f, panel.width - pad * 2f, 72f));
        GUILayout.Label("ABOUT THE GAME", muted);
        GUILayout.Label("CITY CAR RACING", title);
        GUILayout.EndArea();

        float buttonHeight = 54f;
        float scrollHeight = Mathf.Max(140f, height - 168f);
        float contentWidth = panel.width - pad * 2f;
        GUILayout.BeginArea(new Rect(panel.x + pad, panel.y + 102f, contentWidth, scrollHeight));
        aboutScroll = GUILayout.BeginScrollView(aboutScroll, false, false, GUIStyle.none, GUIStyle.none, GUILayout.Width(contentWidth), GUILayout.Height(scrollHeight));
        GUILayout.BeginVertical("box");
        GUILayout.Label("DEVELOPMENT TEAM", muted);
        GUILayout.Label("Krishna Patil  \u2022  Girish Sonar  \u2022  Krutika Sonawne  \u2022  Arti Shinde", subhead);
        GUILayout.Label("City Car Racing is an exciting 3D racing game focused on realistic city circuits, sports cars, Day and Night modes, competitive AI opponents, and four-lap challenges.", copy);
        GUILayout.EndVertical();
        GUILayout.Space(10f);
        GUILayout.BeginVertical("box");
        GUILayout.Label("THE RACE", subhead);
        GUILayout.Label("Take the wheel across a 3D city course. Choose from the cars included in the project, race against AI drivers in a four-lap trial, and build your collection as you progress.", copy);
        GUILayout.EndVertical();
        GUILayout.Space(10f);
        GUILayout.BeginVertical("box");
        GUILayout.Label("FEATURES", subhead);
        string[] features = { "3D city racing", "Multiple selectable cars", "Day & Night modes", "AI opponents", "Four-lap trial races", "Vehicle collection", "Achievements and driver progress" };
        if (contentWidth > 570f)
        {
            for (int i = 0; i < features.Length; i += 2)
            {
                GUILayout.BeginHorizontal();
                GUILayout.Label("◆  " + features[i], copy, GUILayout.ExpandWidth(true));
                GUILayout.Label(i + 1 < features.Length ? "◆  " + features[i + 1] : string.Empty, copy, GUILayout.ExpandWidth(true));
                GUILayout.EndHorizontal();
            }
        }
        else
        {
            foreach (string feature in features) GUILayout.Label("◆  " + feature, copy);
        }
        GUILayout.EndVertical();
        GUILayout.Space(10f);
        GUILayout.BeginVertical("box");
        GUILayout.Label("Developed as an Engineering Graphics Project", subhead);
        GUILayout.Label("Matoshri College of Engineering & Research Centre, Nashik", copy);
        GUILayout.Label("City Car Racing \u2013 2026", copy);
        GUILayout.Label("\u00A9 2026 City Car Racing. All Rights Reserved.", muted);
        GUILayout.EndVertical();
        GUILayout.EndScrollView();
        GUILayout.EndArea();

        GUI.backgroundColor = new Color(0.86f, 0.15f, 0.15f, 1f);
        if (GUI.Button(new Rect(panel.x + pad, panel.y + height - buttonHeight - 18f, contentWidth, buttonHeight), "BACK TO GARAGE", buttonStyle))
            mode = ScreenMode.Garage;
        GUI.backgroundColor = Color.white;
    }

private void DrawMenu()
{
    GUI.color = new Color(0.025f, 0.045f, 0.065f, 0.93f);
    GUI.Box(new Rect(18, 18, Mathf.Min(520, Screen.width * 0.46f), Screen.height - 36), GUIContent.none);
    GUI.color = Color.white;
    GUILayout.BeginArea(new Rect(42, 34, Mathf.Min(472, Screen.width * 0.42f), Screen.height - 68));
    GUILayout.Label("CITY CAR RACING", titleStyle);
    GUILayout.Label("CITY CIRCUIT  /  DRIVER LEVEL " + SaveManager.Level, smallStyle);
    GUILayout.Space(10);

    if (mode == ScreenMode.Garage)
    {
        GUILayout.Label("PREMIUM GARAGE", headingStyle);
        GUILayout.Label(CarNames[selectedCar].ToUpperInvariant() + "  •  " + (selectedCar + 1) + " / " + CarNames.Length, bodyStyle);
        GUILayout.BeginHorizontal();
        if (MenuButton("‹ PREVIOUS", false)) SelectCar(-1);
        if (MenuButton("NEXT ›", false)) SelectCar(1);
        GUILayout.EndHorizontal();
        GUILayout.Label("TOP SPEED " + SpeedStats[selectedCar] + "   •   ACCEL " + AccelStats[selectedCar] + "   •   HANDLING " + HandlingStats[selectedCar], smallStyle);
        GUILayout.BeginHorizontal();
        GUILayout.Label("UPGRADE " + SaveManager.GetPerformanceLevel(CarNames[selectedCar]) + "/5  •  250 COINS", smallStyle);
        if (MenuButton("UPGRADE", false)) SaveManager.UpgradeCar(CarNames[selectedCar], 250);
        GUILayout.EndHorizontal();
        if (MenuButton("START RACE", true)) mode = ScreenMode.PlayerSelection;
        GUILayout.Label("COINS " + SaveManager.Data.coins + "   •   XP " + SaveManager.Data.xp, smallStyle);
        GUILayout.BeginHorizontal();
        if (MenuButton("PROFILE", false)) mode = ScreenMode.Profile;
        if (MenuButton("ACHIEVEMENTS", false)) mode = ScreenMode.Achievements;
        GUILayout.EndHorizontal();
        GUILayout.BeginHorizontal();
        if (MenuButton("CAR COLLECTION", false)) mode = ScreenMode.Collection;
        if (MenuButton("SETTINGS", false)) OpenSettings();
        GUILayout.EndHorizontal();
        GUILayout.BeginHorizontal();
        if (MenuButton("ABOUT US", false)) OpenAboutUsPage();
        if (MenuButton("EXIT", false)) mode = ScreenMode.ExitConfirm;
        GUILayout.EndHorizontal();
    }
    else if (mode == ScreenMode.PlayerSelection)
    {
        GUILayout.Label("SELECT DRIVER", headingStyle);
        GUILayout.BeginHorizontal();
        if (MenuButton((selectedDriver == 0 ? "✓ " : "") + Drivers[0], selectedDriver == 0)) selectedDriver = 0;
        if (MenuButton((selectedDriver == 1 ? "✓ " : "") + Drivers[1], selectedDriver == 1)) selectedDriver = 1;
        GUILayout.EndHorizontal();
        GUILayout.BeginHorizontal();
        if (MenuButton((selectedDriver == 2 ? "✓ " : "") + Drivers[2], selectedDriver == 2)) selectedDriver = 2;
        if (MenuButton((selectedDriver == 3 ? "✓ " : "") + Drivers[3], selectedDriver == 3)) selectedDriver = 3;
        GUILayout.EndHorizontal();
        GUILayout.Label("ENTER YOUR NAME (OPTIONAL)", smallStyle);
        customPlayerName = GUILayout.TextField(customPlayerName, 24, GUILayout.Height(34));
        GUILayout.Label("SELECT VEHICLE  •  " + CarNames[selectedCar], bodyStyle);
        GUILayout.BeginHorizontal();
        if (MenuButton("‹ PREVIOUS CAR", false)) SelectCar(-1);
        if (MenuButton("NEXT CAR ›", false)) SelectCar(1);
        GUILayout.EndHorizontal();
        GUILayout.Label("SPEED " + SpeedStats[selectedCar] + "  •  ACCEL " + AccelStats[selectedCar] + "  •  HANDLING " + HandlingStats[selectedCar], smallStyle);
        if (MenuButton("SELECT CAR / CONTINUE", true)) StartTrialRace();
        if (MenuButton("BACK TO GARAGE", false)) mode = ScreenMode.Garage;
    }
    else if (mode == ScreenMode.Profile)
    {
        SaveData d = SaveManager.Data;
        GUILayout.Label("DRIVER PROFILE", headingStyle);
        GUILayout.Label(d.playerName + "  •  LEVEL " + SaveManager.Level + "  •  " + d.xp + " XP", bodyStyle);
        GUILayout.Label("COINS " + d.coins + "  |  RACES " + d.stats.totalRaces, bodyStyle);
        GUILayout.Label("WINS " + d.stats.wins + "  |  LOSSES " + d.stats.losses + "  |  WIN RATE " + SaveManager.WinPercentage.ToString("F0") + "%", bodyStyle);
        GUILayout.Label("BEST TIME " + (d.stats.bestRaceTime > 0 ? FormatTime(d.stats.bestRaceTime) : "--:--"), bodyStyle);
        GUILayout.Label("RECENT RACES", smallStyle);
        for (int i = 0; i < Mathf.Min(4, d.recentRaces.Count); i++)
        {
            RaceRecord record = d.recentRaces[i];
            GUILayout.Label("#" + record.position + "  " + FormatTime(record.raceTime) + "  " + record.carName + "  +" + record.coinsAwarded, smallStyle);
        }
        if (MenuButton("BACK TO GARAGE", true)) mode = ScreenMode.Garage;
    }
    else if (mode == ScreenMode.Achievements)
    {
        GUILayout.Label("ACHIEVEMENTS", headingStyle);
        string[] ids = { "first_race", "first_win", "five_races", "car_collector" };
        string[] names = { "First Finish", "First Victory", "Race Regular", "Collector" };
        for (int i = 0; i < ids.Length; i++)
        {
            AchievementProgress a = SaveManager.Data.achievements.Find(x => x.id == ids[i]);
            bool unlocked = a != null && a.unlocked;
            GUILayout.Label((unlocked ? "✓ " : "○ ") + names[i] + "  " + (a == null ? 0 : a.progress) , bodyStyle);
            if (unlocked && !a.rewardClaimed && MenuButton("CLAIM " + SaveManager.AchievementReward(ids[i]) + " COINS", false)) SaveManager.ClaimAchievement(ids[i]);
        }
        if (MenuButton("BACK TO GARAGE", true)) mode = ScreenMode.Garage;
    }
    else if (mode == ScreenMode.Collection)
    {
        GUILayout.Label("CAR COLLECTION", headingStyle);
        GUILayout.Label(CarNames[selectedCar] + "  •  " + (selectedCar + 1) + " / " + CarNames.Length, bodyStyle);
        bool unlocked = SaveManager.IsCarUnlocked(CarNames[selectedCar]);
        GUILayout.Label(unlocked ? "UNLOCKED" : "LOCKED  •  " + (500 + selectedCar * 250) + " COINS", smallStyle);
        GUILayout.BeginHorizontal();
        if (MenuButton("‹ PREVIOUS", false)) SelectCollectionCar(-1);
        if (MenuButton("NEXT ›", false)) SelectCollectionCar(1);
        GUILayout.EndHorizontal();
        if (unlocked)
        {
            if (MenuButton("SELECT THIS CAR", true)) SelectCarByIndex(selectedCar);
        }
        else if (MenuButton("PURCHASE", true) && SaveManager.PurchaseCar(CarNames[selectedCar], 500 + selectedCar * 250)) SelectCarByIndex(selectedCar);
        GUILayout.Label("UNLOCKED " + SaveManager.Data.unlockedCarIds.Count + " / " + CarNames.Length + "  •  COINS " + SaveManager.Data.coins, smallStyle);
        if (MenuButton("BACK TO GARAGE", false)) mode = ScreenMode.Garage;
    }
    else if (mode == ScreenMode.Settings)
    {
        SettingsData s = SaveManager.Data.settings;
        GUILayout.Label("SETTINGS", headingStyle);
        GUILayout.Label("MUSIC " + Mathf.RoundToInt(s.musicVolume * 100) + "%", bodyStyle);
        float music = GUILayout.HorizontalSlider(s.musicVolume, 0f, 1f);
        if (!Mathf.Approximately(music, s.musicVolume)) { GameSettings.SetMusicVolume(music); AudioListener.volume = music; }
        GUILayout.Label("SOUND EFFECTS " + Mathf.RoundToInt(s.sfxVolume * 100) + "%", bodyStyle);
        float sfx = GUILayout.HorizontalSlider(s.sfxVolume, 0f, 1f);
        if (!Mathf.Approximately(sfx, s.sfxVolume)) GameSettings.SetSfxVolume(sfx);
        GUILayout.Label("GRAPHICS " + QualitySettings.names[GameSettings.CurrentQualityLevel], bodyStyle);
        if (MenuButton("CHANGE GRAPHICS QUALITY", false)) GameSettings.SetQualityLevel((GameSettings.CurrentQualityLevel + 1) % QualitySettings.names.Length);
        GUILayout.Label("CAMERA SENSITIVITY " + s.cameraSensitivity.ToString("F2"), bodyStyle);
        s.cameraSensitivity = GUILayout.HorizontalSlider(s.cameraSensitivity, 0.25f, 2f);
        s.vibrationEnabled = GUILayout.Toggle(s.vibrationEnabled, "Vibration enabled");
        if (MenuButton("SAVE & BACK", true)) { GameSettings.Commit(); CloseSettings(); }
    }
    else if (mode == ScreenMode.AboutUs)
    {
        GUILayout.Label("ABOUT CITY CAR RACING", headingStyle);
        GUILayout.Label("Race the city circuit, collect cars, and build your driver career.", bodyStyle);
        GUILayout.Label("Developer: Krishna Patil Rajput", bodyStyle);
        if (MenuButton("BACK TO GARAGE", true)) mode = ScreenMode.Garage;
    }
    else if (mode == ScreenMode.ExitConfirm)
    {
        GUILayout.Label("EXIT GAME?", headingStyle);
        GUILayout.Label("Your progress is saved automatically.", bodyStyle);
        if (MenuButton("EXIT", true)) { SaveManager.Save(); Application.Quit(); }
        if (MenuButton("CANCEL", false)) mode = ScreenMode.Garage;
    }
    else
    {
        GUILayout.Label("HOW TO PLAY", headingStyle);
        GUILayout.Label("W / UP accelerate  •  S / DOWN brake/reverse", bodyStyle);
        GUILayout.Label("A / D steer  •  SPACE handbrake  •  ESC pause", bodyStyle);
        if (MenuButton("BACK TO GARAGE", true)) mode = ScreenMode.Garage;
    }
    GUILayout.EndArea();
}
    private bool MenuButton(string label, bool primary)
    {
        GUI.backgroundColor = primary ? new Color(0.94f, 0.30f, 0.08f, 1f) : new Color(0.13f, 0.20f, 0.26f, 1f);
        bool clicked = GUILayout.Button(label, buttonStyle, GUILayout.Height(mode == ScreenMode.MainMenu && primary ? 68 : primary ? 52 : 42), GUILayout.ExpandWidth(true));
        GUI.backgroundColor = Color.white;
        GUILayout.Space(5);
        return clicked;
    }

private void DrawRaceHud()
{
    GUI.color = new Color(0.02f, 0.04f, 0.055f, 0.88f);
    GUI.Box(new Rect(18, 18, 330, 164), GUIContent.none);
    GUI.color = Color.white;
    GUILayout.BeginArea(new Rect(34, 28, 298, 150));
    GUILayout.Label("CITY CIRCUIT  •  4 LAP RACE", smallStyle);
    GUILayout.BeginHorizontal();
    float speed = playerBody != null ? playerBody.linearVelocity.magnitude * 3.6f : 0f;
    GUILayout.Label(Mathf.RoundToInt(speed).ToString("000") + " KM/H", headingStyle);
    GUILayout.Label(currentPosition + " / 4", titleStyle);
    GUILayout.EndHorizontal();
    GUILayout.Label("LAP " + (finish != null ? finish.CurrentLap : 1) + " / 4", bodyStyle);
    GUILayout.Label("TIME " + FormatTime(CurrentRaceTime()), smallStyle);
    GUILayout.EndArea();
    GUI.backgroundColor = new Color(0.94f, 0.30f, 0.08f, 1f);
    if (GUI.Button(new Rect(Screen.width - 132, 22, 112, 42), "PAUSE", buttonStyle)) PauseRace();
    GUI.backgroundColor = Color.white;
    if (Application.isMobilePlatform) DrawMobileControls();
    DrawDriverNameplates();
}

private void DrawMobileControls()
    {
        float y = Screen.height - 108f;
        GUI.color = new Color(0.06f, 0.10f, 0.14f, 0.72f);
        GUI.Box(new Rect(18f, y, Screen.width * 0.37f, 88f), "◀     STEER     ▶");
        GUI.Box(new Rect(Screen.width * 0.43f, y, Screen.width * 0.15f, 88f), "BRAKE");
        GUI.Box(new Rect(Screen.width * 0.62f, y, Screen.width * 0.34f, 88f), "ACCELERATE");
        GUI.color = Color.white;
    }

private void DrawDriverNameplates()
    {
        if (sceneCamera == null) return;
        if (player != null) DrawDriverNameplate(player.transform, PlayerPrefs.GetString("PlayerName", Drivers[0]));
        if (cachedRacers == null) return;
        string[] names = cachedOpponentNames ?? (cachedOpponentNames = OpponentDriverNames());
        for (int i = 0; i < cachedRacers.Length; i++)
        {
            OpponentCarWaypoints racer = cachedRacers[i];
            if (racer == null || racer.OpponentCar == null) continue;
            string objectName = racer.OpponentCar.name.ToLowerInvariant();
            int slot = objectName.Contains("opponentcar2") ? 2 : objectName.Contains("opponentcar1") ? 1 : 0;
            DrawDriverNameplate(racer.OpponentCar.transform, names[slot]);
        }
    }

    private void DrawDriverNameplate(Transform target, string driver)
    {
        Vector3 screen = sceneCamera.WorldToScreenPoint(target.position + Vector3.up * 2.2f);
        if (screen.z <= 0f) return;
        Rect label = new Rect(screen.x - 90f, Screen.height - screen.y - 18f, 180f, 24f);
        GUI.color = new Color(0.02f, 0.04f, 0.055f, 0.9f);
        GUI.Box(label, GUIContent.none);
        GUI.color = Color.white;
        GUI.Label(label, driver, smallStyle);
    }

private void DrawPause()
    {
        DrawCenterPanel("RACE PAUSED", () =>
        {
            if (MenuButton("RESUME", true)) ResumeRace();
            if (MenuButton("RESTART", false)) RestartRace();
            if (MenuButton("SETTINGS", false)) OpenSettings();
            if (MenuButton("EXIT TO GARAGE", false)) GoToGarage();
            if (MenuButton("MAIN MENU", false)) GoToMainMenu();
        });
    }

    private string OpponentDriverName(GameObject opponent)
    {
        int selected = Mathf.Clamp(selectedDriver, 0, 3);
        string objectName = opponent != null ? opponent.name.ToLowerInvariant() : string.Empty;
        int slot = objectName.Contains("opponentcar2") ? 2 :
                   objectName.Contains("opponentcar1") ? 1 : 0;
        return Drivers[(selected + slot + 1) % 4];
    }

    private string[] OpponentDriverNames()
    {
        return new string[]
        {
            Drivers[(selectedDriver + 1) % 4],
            Drivers[(selectedDriver + 2) % 4],
            Drivers[(selectedDriver + 3) % 4]
        };
    }

    private void RecordRaceResults()
    {
        if (raceRecorded) return;
        raceRecorded = true;
        int place = finish != null ? Mathf.Clamp(finish.PlayerPosition, 1, 4) : Mathf.Clamp(PlayerPrefs.GetInt("LastRacePosition", 4), 1, 4);
        float time = finish != null ? finish.FinishTime : PlayerPrefs.GetFloat("LastRaceTime", CurrentRaceTime());
        int coins = place == 1 ? 500 : place == 2 ? 300 : place == 3 ? 200 : 100;
        int xp = place == 1 ? 300 : place == 2 ? 200 : place == 3 ? 120 : 80;
        string opponents = string.Join(", ", OpponentDriverNames());
        SaveManager.RecordRace(place, time, finish != null ? finish.PlayerLapsCompleted : PlayerPrefs.GetInt("LastRaceLaps", 4),
            CarNames[selectedCar], opponents, coins, xp, highestSpeedKmh);
    }

private void DrawResults() { int place=finish!=null?finish.PlayerPosition:PlayerPrefs.GetInt("LastRacePosition",4); float time=finish!=null?finish.FinishTime:PlayerPrefs.GetFloat("LastRaceTime",CurrentRaceTime()); string winner=finish!=null?finish.WinnerName:PlayerPrefs.GetString("LastRaceWinner","Unknown"); int coins=place==1?500:place==2?300:place==3?200:100; int xp=place==1?300:place==2?200:place==3?120:80; GUI.color=new Color(0.02f,0.04f,0.055f,0.95f); GUI.Box(new Rect(0,0,Screen.width,Screen.height),GUIContent.none); GUI.color=Color.white; DrawCenterPanel(place==1?"YOU WIN":"YOU LOSE",()=>{ GUILayout.Label("FINAL POSITION     "+place+" / 4",bodyStyle); GUILayout.Label("RACE TIME          "+FormatTime(time),bodyStyle); GUILayout.Label("WINNER             "+winner,bodyStyle); GUILayout.Label("OPPONENTS          "+string.Join(", ",OpponentDriverNames()),smallStyle); GUILayout.Label("REWARDS             +"+coins+" COINS   •   +"+xp+" XP",bodyStyle); GUILayout.Space(14); if(MenuButton("PLAY AGAIN",true)) RestartRace(); if(MenuButton("RETURN TO GARAGE",false)) GoToGarage(); }); }

    private void DrawCenterPanel(string title, System.Action content)
    {
        float width = Mathf.Min(480, Screen.width - 40);
        float height = Mathf.Min(430, Screen.height - 40);
        float x = (Screen.width - width) * 0.5f;
        float y = (Screen.height - height) * 0.5f;
        GUI.color = new Color(0.035f, 0.055f, 0.075f, 0.96f);
        GUI.Box(new Rect(x, y, width, height), GUIContent.none);
        GUI.color = Color.white;
        GUILayout.BeginArea(new Rect(x + 32, y + 24, width - 64, height - 48));
        GUILayout.Label(title, titleStyle);
        GUILayout.Space(18);
        content();
        GUILayout.EndArea();
    }

private float CurrentRaceTime()
    {
        if (finish != null && finish.FinishTime > 0f) return finish.FinishTime;
        if (cachedTimer == null) cachedTimer = FindFirstObjectByType<Timer>();
        return cachedTimer != null ? cachedTimer.RaceElapsedTime : 0f;
    }

private static string FormatTime(float seconds)
    {
        int minutes = Mathf.FloorToInt(seconds / 60f);
        float remainder = seconds - minutes * 60f;
        return minutes.ToString("00") + ":" + remainder.ToString("00.00");
    }

    private void EnsureStyles()
    {
        if (titleStyle != null) return;
        titleStyle = new GUIStyle(GUI.skin.label) { fontSize = 34, fontStyle = FontStyle.Bold, alignment = TextAnchor.MiddleLeft, richText = true };
        headingStyle = new GUIStyle(GUI.skin.label) { fontSize = 23, fontStyle = FontStyle.Bold, alignment = TextAnchor.MiddleLeft, richText = true };
        bodyStyle = new GUIStyle(GUI.skin.label) { fontSize = 16, alignment = TextAnchor.MiddleLeft, richText = true, wordWrap = true };
        smallStyle = new GUIStyle(GUI.skin.label) { fontSize = 12, fontStyle = FontStyle.Bold, alignment = TextAnchor.MiddleLeft, richText = true };
        buttonStyle = new GUIStyle(GUI.skin.button) { fontSize = 16, fontStyle = FontStyle.Bold, alignment = TextAnchor.MiddleCenter };
    }


private GameObject CreateVisualOnlyCar(GameObject prefab, string objectName)
    {
        // Keep the model inactive while its unsupported physics components are removed.
        GameObject holder = new GameObject(objectName);
        holder.SetActive(false);
        GameObject model = Instantiate(prefab, holder.transform);
        model.name = objectName + "_Model";

        foreach (Collider collider in model.GetComponentsInChildren<Collider>(true))
            collider.enabled = false;

        foreach (Rigidbody body in model.GetComponentsInChildren<Rigidbody>(true))
        {
            body.isKinematic = true;
            body.detectCollisions = false;
        }

        holder.SetActive(true);
        return holder;
    }
}
