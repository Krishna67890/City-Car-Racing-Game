using System.Collections.Generic;
using UnityEngine;
using UnityEngine.SceneManagement;

public class CityRaceFinish : MonoBehaviour
{
    public GameObject playerCar;
    private readonly List<string> earlierFinishers = new List<string>();
    private readonly HashSet<OpponentCar> registered = new HashSet<OpponentCar>();
    private bool playerFinished;
    private bool playerLapStarted;
    private readonly HashSet<OpponentCar> opponentLapStarted = new HashSet<OpponentCar>();
private readonly List<Vector3> checkpoints = new List<Vector3>();
    private readonly Dictionary<OpponentCar, int> opponentWaypointAtLastLine = new Dictionary<OpponentCar, int>();
    private int playerCheckpointIndex;
    [Range(4f, 14f)] public float checkpointRadius = 9f;
private int playerLaps;
    private readonly Dictionary<OpponentCar, int> opponentLaps = new Dictionary<OpponentCar, int>();
    private readonly Dictionary<GameObject, float> lastCrossing = new Dictionary<GameObject, float>();

    public const int LapsToFinish = 4;

    public bool RaceStarted
    {
        get
        {
            Timer raceTimer = FindFirstObjectByType<Timer>();
            return raceTimer == null || raceTimer.RaceStarted;
        }
    }
    public int PlayerLapsCompleted => playerLaps;
    public int GetOpponentLapsCompleted(OpponentCar opponent)
    {
        int laps;
        return opponent != null && opponentLaps.TryGetValue(opponent, out laps) ? laps : 0;
    }
public int CurrentLap => Mathf.Min(LapsToFinish, playerLaps + 1);
public bool RaceFinished => playerFinished;
    public int PlayerPosition { get; private set; }
    public string WinnerName { get; private set; }
    public float FinishTime { get; private set; }
    public IReadOnlyList<string> Finishers => earlierFinishers;

    private void Awake()
    {
        Finish legacy = GetComponent<Finish>();
        if (legacy != null)
        {
            legacy.enabled = false;
            if (legacy.finishCanvas != null) legacy.finishCanvas.SetActive(false);
            if (legacy.finishUI != null) legacy.finishUI.SetActive(false);
        }

        Collider line = GetComponent<Collider>();
        if (line != null)
        {
            line.enabled = true;
            line.isTrigger = true;
        }

        if (playerCar == null)
        {
            PlayerCarControler controller = FindFirstObjectByType<PlayerCarControler>();
            if (controller != null) playerCar = controller.gameObject;
        }
    }

public void ConfigureCheckpoints(Vector3[] route)
    {
        checkpoints.Clear();
        playerCheckpointIndex = 0;
        if (route == null || route.Length < 8) return;
        int nearestIndex = 0;
        float nearestDistance = float.MaxValue;
        Vector3 startPosition = playerCar != null ? playerCar.transform.position : transform.position;
        for (int i = 0; i < route.Length; i++)
        {
            float distance = (route[i] - startPosition).sqrMagnitude;
            if (distance < nearestDistance) { nearestDistance = distance; nearestIndex = i; }
        }
        int count = Mathf.Clamp(route.Length / 2, 6, 10);
        for (int i = 1; i <= count; i++)
        {
            int offset = Mathf.RoundToInt(i * route.Length / (float)(count + 1));
            checkpoints.Add(route[(nearestIndex + offset) % route.Length]);
        }
    }

    private void Update()
    {
        if (!playerLapStarted || playerFinished || !RaceStarted || playerCheckpointIndex >= checkpoints.Count || playerCar == null) return;
        Vector3 target = checkpoints[playerCheckpointIndex];
        target.y = playerCar.transform.position.y;
        if ((playerCar.transform.position - target).sqrMagnitude <= checkpointRadius * checkpointRadius)
        {
            playerCheckpointIndex++;
            Debug.Log("Checkpoint " + playerCheckpointIndex + "/" + checkpoints.Count);
        }
    }

private void OnTriggerEnter(Collider other)
    {
        if (playerFinished || other == null || !RaceStarted) return;
        PlayerCarControler player = other.GetComponentInParent<PlayerCarControler>();
        if (player != null && (playerCar == null || player.gameObject == playerCar))
        {
            if (!CanCountCrossing(player.gameObject)) return;
            if (!playerLapStarted)
            {
                playerLapStarted = true;
                playerCheckpointIndex = 0;
                return;
            }
            if (checkpoints.Count == 0 || playerCheckpointIndex < checkpoints.Count)
            {
                Debug.Log("Finish crossing ignored: required course checkpoints have not been passed.");
                return;
            }
            playerLaps = Mathf.Min(LapsToFinish, playerLaps + 1);
            playerCheckpointIndex = 0;
            Debug.Log("Player completed lap " + playerLaps + "/" + LapsToFinish);
            if (playerLaps >= LapsToFinish) FinishPlayer();
            return;
        }

        OpponentCar opponent = other.GetComponentInParent<OpponentCar>();
        if (opponent == null || !CanCountCrossing(opponent.gameObject)) return;
        OpponentCarWaypoints route = opponent.GetComponent<OpponentCarWaypoints>();
        if (route == null) return;
        if (!opponentLapStarted.Contains(opponent))
        {
            opponentLapStarted.Add(opponent);
            opponentWaypointAtLastLine[opponent] = route.PassedWaypoints;
            return;
        }
        int previousVisits;
        opponentWaypointAtLastLine.TryGetValue(opponent, out previousVisits);
        int requiredVisits = Mathf.Max(1, route.WaypointCount - 2);
        if (route.PassedWaypoints - previousVisits < requiredVisits)
        {
            Debug.Log(opponent.name + " finish crossing ignored: route checkpoints incomplete.");
            return;
        }
        opponentWaypointAtLastLine[opponent] = route.PassedWaypoints;
        int completed;
        opponentLaps.TryGetValue(opponent, out completed);
        completed = Mathf.Min(LapsToFinish, completed + 1);
        opponentLaps[opponent] = completed;
        if (completed >= LapsToFinish && registered.Add(opponent))
        {
            string driver = DriverForOpponent(opponent);
            earlierFinishers.Add(driver);
            Debug.Log(driver + " completed all " + LapsToFinish + " laps.");
        }
    }

    private bool CanCountCrossing(GameObject car)
    {
        GameObject id = car;
        float now = Time.unscaledTime;
        float previous;
        if (lastCrossing.TryGetValue(id, out previous) && now - previous < 2.5f) return false;
        lastCrossing[id] = now;
        return true;
    }

    private string DriverForOpponent(OpponentCar opponent)
    {
        int selected = Mathf.Clamp(PlayerPrefs.GetInt("SelectedDriverIndex", 0), 0, 3);
        string objectName = opponent.gameObject.name.ToLowerInvariant();
        int slot = objectName.Contains("opponentcar2") ? 2 :
                   objectName.Contains("opponentcar1") ? 1 : 0;
        return CarCatalog.DriverNames[(selected + slot + 1) % 4];
    }

private void FinishPlayer()
    {
        if (playerFinished) return;
        playerFinished = true;
        PlayerPosition = Mathf.Clamp(earlierFinishers.Count + 1, 1, 4);
        string playerName = PlayerPrefs.GetString("PlayerName", "Krishna Patil");
        WinnerName = earlierFinishers.Count == 0 ? playerName : earlierFinishers[0];
        Timer timer = FindFirstObjectByType<Timer>();
        FinishTime = timer != null ? timer.RaceElapsedTime : Mathf.Max(0f, Time.timeSinceLevelLoad);

        PlayerPrefs.SetInt("LastRacePosition", PlayerPosition);
        PlayerPrefs.SetFloat("LastRaceTime", FinishTime);
        PlayerPrefs.SetString("LastRaceWinner", WinnerName);
        PlayerPrefs.SetInt("LastRaceLaps", playerLaps);
        PlayerPrefs.Save();

        Time.timeScale = 0f;
        Debug.Log("Player finished " + PlayerPosition + "/4 after " + playerLaps +
                  " laps in " + FinishTime.ToString("F2") + " seconds. Winner: " + WinnerName);
    }

    public void RestartRace()
    {
        Time.timeScale = 1f;
        SceneManager.LoadScene(SceneManager.GetActiveScene().name);
    }

    public void OpenGarage()
    {
        Time.timeScale = 1f;
        PlayerPrefs.SetInt("OpenGarageOnLoad", 1);
        SceneManager.LoadScene("Garage");
    }

    public void OpenMainMenu()
    {
        Time.timeScale = 1f;
        PlayerPrefs.SetInt("OpenGarageOnLoad", 0);
        SceneManager.LoadScene("Garage");
    }
}