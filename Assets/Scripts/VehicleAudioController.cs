using UnityEngine;

[DisallowMultipleComponent]
public sealed class VehicleAudioController : MonoBehaviour
{
    private AudioSource idleSource;
    private AudioSource revSource;
    private AudioSource brakeSource;
    private AudioClip idleClip;
    private AudioClip revClip;
    private AudioClip coastClip;
    private AudioClip startClip;
    private AudioClip impactClip;
    private PlayerCarControler player;
    private OpponentCar opponent;
    private Rigidbody body;
    private float lastImpactTime;
    private bool wasBraking;

    private void Awake()
    {
        player = GetComponent<PlayerCarControler>();
        opponent = GetComponent<OpponentCar>();
        body = GetComponent<Rigidbody>();
        idleClip = Resources.Load<AudioClip>("CityAudio/idle");
        revClip = Resources.Load<AudioClip>("CityAudio/low_on");
        coastClip = Resources.Load<AudioClip>("CityAudio/low_off");
        startClip = Resources.Load<AudioClip>("CityAudio/CarStart");
        impactClip = Resources.Load<AudioClip>("CityAudio/CarStart2");

        idleSource = CreateSource("Engine Idle", idleClip, true, 0.68f);
        revSource = CreateSource("Engine Load", revClip, true, 0f);
        brakeSource = CreateSource("Engine Coast", coastClip, false, 0.5f);
        if (startClip != null) brakeSource.PlayOneShot(startClip, 0.55f);
    }

    private AudioSource CreateSource(string sourceName, AudioClip clip, bool loop, float volume)
    {
        var source = gameObject.AddComponent<AudioSource>();
        source.clip = clip;
        source.loop = loop;
        source.playOnAwake = false;
        source.spatialBlend = 1f;
        source.minDistance = 4f;
        source.maxDistance = 45f;
        source.volume = volume * SaveManager.Data.settings.sfxVolume;
        if (clip != null && loop) source.Play();
        return source;
    }

    private void Update()
    {
        float speed = body != null ? body.linearVelocity.magnitude : 0f;
        float throttle = player != null
            ? Mathf.Clamp01(Mathf.Abs(player.presentAcceleration) / Mathf.Max(1f, player.accelerationForce))
            : opponent != null && opponent.movingSpeed > 0.1f ? 0.72f : 0f;
        bool braking = player != null && player.presentBreakForce > 0f;
        float load = Mathf.Clamp01(throttle * 0.65f + speed / 55f * 0.6f);
        if (idleSource != null) idleSource.volume = Mathf.Lerp(0.56f, 0.16f, load) * SaveManager.Data.settings.sfxVolume;
        if (revSource != null)
        {
            revSource.volume = Mathf.Lerp(0.02f, 0.72f, load) * SaveManager.Data.settings.sfxVolume;
            revSource.pitch = Mathf.Lerp(0.82f, 1.18f, Mathf.Clamp01(speed / 48f));
        }
        if (braking && !wasBraking && coastClip != null)
            brakeSource.PlayOneShot(coastClip, 0.55f * SaveManager.Data.settings.sfxVolume);
        wasBraking = braking;
    }

    private void OnCollisionEnter(Collision collision)
    {
        if (Time.time - lastImpactTime < 0.45f || impactClip == null) return;
        lastImpactTime = Time.time;
        brakeSource.PlayOneShot(impactClip, Mathf.Clamp01(collision.relativeVelocity.magnitude / 16f) * 0.65f * SaveManager.Data.settings.sfxVolume);
    }
}