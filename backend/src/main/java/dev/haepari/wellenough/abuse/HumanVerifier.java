package dev.haepari.wellenough.abuse;

/** 진단을 보낸 쪽이 사람인지 확인한다. */
public interface HumanVerifier {

	/**
	 * @param token 브라우저의 확인 위젯이 준 토큰
	 * @param remoteIp 사용자 IP
	 * @throws HumanVerificationFailedException 확인에 실패했을 때
	 * @throws HumanVerificationUnavailableException 확인 서비스에 연결하지 못했을 때
	 */
	void verify(String token, String remoteIp);

}
