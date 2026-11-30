package dev.haepari.wellenough.diagnosis;

/** 유산소를 판정할 수 없는 이유. */
public enum NotJudgeableReason {

	/** 격렬한 활동이나 중간정도 활동의 시간을 모른다. */
	UNKNOWN_TIME,

	/** 하루 활동 합계가 960분을 넘는데 사용자가 맞다고 확인했다. IPAQ 지침 7.2는 이런 응답을 분석에서 뺀다. */
	DAILY_TOTAL_EXCEEDED

}
