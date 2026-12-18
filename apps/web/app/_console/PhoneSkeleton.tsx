import { skyVars, type SkyTime, type Weather } from "@/app/_shared/ui";
import styles from "./PhoneSkeleton.module.css";

export function PhoneSkeleton({
  time,
  weather,
  light,
  loading,
}: {
  time: SkyTime;
  weather: Weather;
  light: boolean;
  loading: boolean;
}) {
  return (
    <div
      className={styles.skeleton}
      data-shown={loading ? "true" : undefined}
      style={skyVars(time, weather, light)}
      aria-hidden="true"
    >
      <i className={styles.weather} />
      <i className={styles.mark} />
      <i className={styles.title} />
      <i className={`${styles.title} ${styles.short}`} />
      <i className={styles.card} />
      <i className={styles.dock} />
    </div>
  );
}
