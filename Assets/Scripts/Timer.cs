using System.Collections;
using UnityEngine;
using TMPro;

public class Timer : MonoBehaviour
{
    [Header("Timer")]
    public float countDownTimer = 5f;

    [Header("Opponent Cars")]
    public OpponentCar OpponentCar;
    public OpponentCar OpponentCar1;
    public OpponentCar OpponentCar2;

    [Header("UI")]
    public TMP_Text CountDownText;

    [Header("Player")]
    public PlayerCarControler playerCarController;

    private bool raceStarted = false;
    private float raceStartTime;
    public bool RaceStarted => raceStarted;
    public float RaceElapsedTime => raceStarted ? Mathf.Max(0f, Time.timeSinceLevelLoad - raceStartTime) : 0f;


private void Start()
    {
        Time.timeScale = 1f;
        raceStarted = false;
        raceStartTime = 0f;
        if (CountDownText != null)
        {
            CountDownText.alignment = TextAlignmentOptions.Center;
            CountDownText.color = new Color32(255, 200, 0, 255);
        }
        StartCoroutine(TimeCount());
    }

    private void Update()
    {
        if (!raceStarted)
        {
            if (playerCarController != null)
                playerCarController.enabled = false;

            if (OpponentCar != null)
                OpponentCar.movingSpeed = 0f;

            if (OpponentCar1 != null)
                OpponentCar1.movingSpeed = 0f;

            if (OpponentCar2 != null)
                OpponentCar2.movingSpeed = 0f;
        }
    }

private IEnumerator TimeCount()
    {
        float remaining = Mathf.Max(0f, countDownTimer);
        if (CountDownText != null) CountDownText.gameObject.SetActive(true);

        while (remaining > 0f)
        {
            if (CountDownText != null) CountDownText.text = Mathf.CeilToInt(remaining).ToString();
            yield return new WaitForSeconds(1f);
            remaining -= 1f;
        }

        if (CountDownText != null) CountDownText.text = "GO!";
        raceStartTime = Time.timeSinceLevelLoad;
        raceStarted = true;

        if (OpponentCar != null) OpponentCar.movingSpeed = 10f;
        if (OpponentCar1 != null) OpponentCar1.movingSpeed = 9f;
        if (OpponentCar2 != null) OpponentCar2.movingSpeed = 9f;
        if (playerCarController != null) playerCarController.enabled = true;

        yield return new WaitForSeconds(1f);
        if (CountDownText != null) CountDownText.gameObject.SetActive(false);
    }
}