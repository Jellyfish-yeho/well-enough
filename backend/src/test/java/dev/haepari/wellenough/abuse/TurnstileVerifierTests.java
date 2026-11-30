package dev.haepari.wellenough.abuse;

import static org.assertj.core.api.Assertions.assertThatNoException;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.content;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServerError;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import java.net.URI;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;

class TurnstileVerifierTests {

	private static final URI VERIFY_URL = URI.create("https://turnstile.test/siteverify");

	private final RestClient.Builder builder = RestClient.builder();

	private final MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();

	private final TurnstileVerifier verifier = new TurnstileVerifier(builder.build(),
			new TurnstileProperties("secret-key", VERIFY_URL));

	@Test
	void sendsSecretTokenAndIpAsForm() {
		MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
		form.add("secret", "secret-key");
		form.add("response", "token");
		form.add("remoteip", "10.0.0.1");
		server.expect(requestTo(VERIFY_URL))
			.andExpect(method(HttpMethod.POST))
			.andExpect(content().formData(form))
			.andRespond(withSuccess("{\"success\":true,\"error-codes\":[]}", MediaType.APPLICATION_JSON));

		assertThatNoException().isThrownBy(() -> verifier.verify("token", "10.0.0.1"));
		server.verify();
	}

	@Test
	void failsWhenCloudflareRejectsToken() {
		server.expect(requestTo(VERIFY_URL))
			.andRespond(withSuccess("{\"success\":false,\"error-codes\":[\"timeout-or-duplicate\"]}",
					MediaType.APPLICATION_JSON));

		assertThatThrownBy(() -> verifier.verify("token", "10.0.0.1"))
			.isInstanceOf(HumanVerificationFailedException.class);
	}

	@Test
	void failsClosedWhenCloudflareIsUnavailable() {
		server.expect(requestTo(VERIFY_URL)).andRespond(withServerError());

		assertThatThrownBy(() -> verifier.verify("token", "10.0.0.1"))
			.isInstanceOf(HumanVerificationUnavailableException.class);
	}

	@Test
	void hidesSecretInToString() {
		assertThatNoException().isThrownBy(() -> {
			if (new TurnstileProperties("secret-key", VERIFY_URL).toString().contains("secret-key")) {
				throw new AssertionError("secret leaked");
			}
		});
	}

}
