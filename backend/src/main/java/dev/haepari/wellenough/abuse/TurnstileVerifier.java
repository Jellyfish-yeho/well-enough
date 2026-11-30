package dev.haepari.wellenough.abuse;

import com.fasterxml.jackson.annotation.JsonProperty;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.MediaType;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

/**
 * Cloudflare Turnstile 토큰을 Cloudflare에 보내 검증한다. 토큰은 5분 동안 한 번만 쓸 수 있다.
 *
 * @see <a href="https://developers.cloudflare.com/turnstile/get-started/server-side-validation/">Turnstile 서버 검증</a>
 */
public class TurnstileVerifier implements HumanVerifier {

	private static final Logger log = LoggerFactory.getLogger(TurnstileVerifier.class);

	private final RestClient restClient;

	private final TurnstileProperties properties;

	public TurnstileVerifier(RestClient restClient, TurnstileProperties properties) {
		this.restClient = restClient;
		this.properties = properties;
	}

	@Override
	public void verify(String token, String remoteIp) {
		MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
		form.add("secret", properties.secretKey());
		form.add("response", token);
		form.add("remoteip", remoteIp);
		SiteverifyResponse response;
		try {
			response = restClient.post()
				.uri(properties.verifyUrl())
				.contentType(MediaType.APPLICATION_FORM_URLENCODED)
				.body(form)
				.retrieve()
				.body(SiteverifyResponse.class);
		}
		catch (RestClientException exception) {
			throw new HumanVerificationUnavailableException(exception);
		}
		if (response == null || !response.success()) {
			log.info("Turnstile verification failed: {}", response == null ? "empty response" : response.errorCodes());
			throw new HumanVerificationFailedException();
		}
	}

	record SiteverifyResponse(boolean success, @JsonProperty("error-codes") List<String> errorCodes) {
	}

}
