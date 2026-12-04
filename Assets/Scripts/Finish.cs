using UnityEngine;
using UnityEngine.SceneManagement;
using TMPro;

public class Finish : MonoBehaviour
{
    [Header("UI")]
    public GameObject finishCanvas;
    public GameObject finishUI;
    public TextMeshProUGUI statusText;

    [Header("Player")]
    public GameObject playerCar;

    private bool raceFinished = false;

    private void Start()
    {
        if (finishCanvas != null)
            finishCanvas.SetActive(false);

        if (finishUI != null)
            finishUI.SetActive(false);

        if (playerCar == null)
        {
            playerCar = GameObject.FindWithTag("Player");
        }

        // Ensure this Finish trigger collider has isTrigger = true
        Collider col = GetComponent<Collider>();
        if (col != null)
        {
            col.isTrigger = true;
        }
    }

    private void OnTriggerEnter(Collider other)
    {
        if (raceFinished)
            return;

        Debug.Log("FINISH LINE TRIGGER ENTERED BY: " + other.gameObject.name + " (Tag: " + other.tag + ")");

        // Check if Player car (Krishna Patil) reached finish -> WIN
        if (IsPlayerCar(other))
        {
            TriggerWin();
            return;
        }

        // Check if Opponent car reached finish -> LOOSE
        if (IsOpponentCar(other, out string opponentName))
        {
            TriggerLose(opponentName);
            return;
        }
    }

    private bool IsPlayerCar(Collider other)
    {
        if (playerCar != null)
        {
            if (other.gameObject == playerCar || other.transform.IsChildOf(playerCar.transform))
                return true;
        }

        if (other.CompareTag("Player") || other.name.ToLower().Contains("player") || other.name.ToLower().Contains("krishna"))
            return true;

        // Check root parent
        Transform root = other.transform.root;
        if (root.CompareTag("Player") || root.name.ToLower().Contains("player"))
            return true;

        return false;
    }

    private bool IsOpponentCar(Collider other, out string opponentName)
    {
        opponentName = "Opponent Car";
        Transform current = other.transform;

        while (current != null)
        {
            string name = current.name;
            string lowerName = name.ToLower();

            if (lowerName.Contains("opponent") || lowerName.Contains("car1") || lowerName.Contains("car2") || lowerName.Contains("car3") || lowerName.Contains("krutika") || lowerName.Contains("girish") || lowerName.Contains("arti"))
            {
                if (lowerName.Contains("1") || lowerName.Contains("krutika") || lowerName.Contains("car1"))
                {
                    opponentName = "2_car) Krutika Sonawne";
                }
                else if (lowerName.Contains("2") || lowerName.Contains("girish") || lowerName.Contains("car2"))
                {
                    opponentName = "3_car) Girish Sonar";
                }
                else if (lowerName.Contains("3") || lowerName.Contains("arti") || lowerName.Contains("car3"))
                {
                    opponentName = "4_car) Arti Shinde";
                }
                else
                {
                    opponentName = "Opponent Car";
                }
                return true;
            }

            current = current.parent;
        }

        if (other.CompareTag("Opponent") || other.transform.root.CompareTag("Opponent"))
        {
            opponentName = "Opponent Driver";
            return true;
        }

        return false;
    }

    private void TriggerWin()
    {
        raceFinished = true;
        Debug.Log("PLAYER (Krishna Patil) TOUCHED FINISH POINT -> YOU WIN!");
        ShowScreen("1_car) Krishna Patil WINS! - YOU WIN!");
    }

    private void TriggerLose(string opponentName)
    {
        raceFinished = true;
        Debug.Log(opponentName + " TOUCHED FINISH POINT -> YOU LOOSE!");
        ShowScreen(opponentName + " WINS! - YOU LOOSE!");
    }

    private void ShowScreen(string msg)
    {
        if (finishCanvas != null)
            finishCanvas.SetActive(true);

        if (finishUI != null)
            finishUI.SetActive(true);

        if (statusText == null)
        {
            GameObject statusObj = GameObject.Find("StatusText");
            if (statusObj != null)
                statusText = statusObj.GetComponent<TextMeshProUGUI>();
        }

        if (statusText != null)
        {
            statusText.text = msg;
        }

        Time.timeScale = 0f;
    }

    public void RestartMatch()
    {
        Time.timeScale = 1f;
        SceneManager.LoadScene(SceneManager.GetActiveScene().name);
    }

    public void OpenGarage()
    {
        Time.timeScale = 1f;
        SceneManager.LoadScene("Garage");
    }


private void Awake()
    {
        // CityRaceFinish is the authoritative result system in the current race scene.
        // Disable this legacy handler before physics can report an opponent crossing.
        if (GetComponent<CityRaceFinish>() != null)
            enabled = false;
    }
}
