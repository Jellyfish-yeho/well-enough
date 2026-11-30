import styles from "./result.module.css";

/** 게이지 눈금의 끝. 기준(150분)과 충분 이상(300분)이 모두 보이도록 360분으로 고정한다. */
export const GAUGE_MAX_MINUTES = 360;

const WIDTH = 360;
const HEIGHT = 16;

interface Props {
  convertedMinutes: number;
  targetMinutes: number;
  plusMinutes: number;
  label: string;
  targetLabel: string;
  plusLabel: string;
}

/**
 * 환산 시간 게이지. 그림은 스크린리더에게 label 문장 하나로 읽힌다.
 * 360분을 넘으면 끝까지 채운다.
 */
export function Gauge({ convertedMinutes, targetMinutes, plusMinutes, label, targetLabel, plusLabel }: Props) {
  const scale = (minutes: number) => (Math.min(Math.max(minutes, 0), GAUGE_MAX_MINUTES) / GAUGE_MAX_MINUTES) * WIDTH;

  return (
    <div className={styles.gauge}>
      <svg
        className={styles.gaugeSvg}
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        preserveAspectRatio="none"
        role="img"
        aria-label={label}
      >
        <rect className={styles.gaugeTrack} x="0" y="0" width={WIDTH} height={HEIGHT} rx="8" />
        <rect className={styles.gaugeFill} x="0" y="0" width={scale(convertedMinutes)} height={HEIGHT} rx="8" />
        <line className={styles.gaugeMark} x1={scale(targetMinutes)} x2={scale(targetMinutes)} y1="0" y2={HEIGHT} />
        <line className={styles.gaugeMarkPlus} x1={scale(plusMinutes)} x2={scale(plusMinutes)} y1="0" y2={HEIGHT} />
      </svg>
      <div className={styles.gaugeScale} aria-hidden="true">
        <span className={styles.gaugeZero}>0</span>
        <span className={styles.gaugeTargetLabel}>{targetLabel}</span>
        <span className={styles.gaugePlusLabel}>{plusLabel}</span>
      </div>
    </div>
  );
}
