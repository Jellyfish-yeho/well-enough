package dev.haepari.wellenough.diagnosis.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;

import dev.haepari.wellenough.TestcontainersConfiguration;
import dev.haepari.wellenough.abuse.HumanVerificationFailedException;
import dev.haepari.wellenough.abuse.HumanVerificationUnavailableException;
import dev.haepari.wellenough.abuse.HumanVerifier;
import dev.haepari.wellenough.web.AnonymousIdCookie;
import jakarta.servlet.http.Cookie;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MockMvcTester.MockMvcRequestBuilder;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class DiagnosisApiTests {

	private static final String SECRET = "test-proxy-secret";

	private static final AtomicInteger IP_SEQUENCE = new AtomicInteger(1);

	// 격렬 2일×30분, 중간 1일×50분 → 환산 50 + 60×2 = 170분, 충족
	private static final String MET_BODY = """
			{"vigorous":{"days":2,"minutesPerDay":30},"moderate":{"days":1,"minutesPerDay":50},
			 "walking":{"days":5,"minutesPerDay":20},"sittingMinutesPerDay":480,"strengthDays":1,
			 "turnstileToken":"token"}""";

	@Autowired
	private MockMvcTester mvc;

	@Autowired
	private JdbcClient jdbc;

	@MockitoBean
	private HumanVerifier humanVerifier;

	@Test
	void judgesSavesAndIssuesAnonymousIdCookie() {
		MvcTestResult result = submit(MET_BODY, null, newIp());

		assertThat(result).hasStatus(201);
		assertThat(result).bodyJson().extractingPath("$.aerobic.verdict").isEqualTo("MET");
		assertThat(result).bodyJson().extractingPath("$.aerobic.convertedMinutes").isEqualTo(170);
		assertThat(result).bodyJson().extractingPath("$.aerobic.shortfallMinutes").isEqualTo(0);
		assertThat(result).bodyJson().extractingPath("$.aerobic.targetMinutes").isEqualTo(150);
		assertThat(result).bodyJson().extractingPath("$.aerobic.moderateMinutes").isEqualTo(50);
		assertThat(result).bodyJson().extractingPath("$.aerobic.vigorousMinutes").isEqualTo(60);
		assertThat(result).bodyJson().extractingPath("$.strength.met").isEqualTo(false);
		assertThat(result).bodyJson().extractingPath("$.answers.walking.minutesPerDay").isEqualTo(20);
		String setCookie = result.getResponse().getHeader(HttpHeaders.SET_COOKIE);
		assertThat(setCookie).startsWith(AnonymousIdCookie.NAME + "=")
			.contains("HttpOnly", "SameSite=Lax", "Path=/", "Max-Age=34560000");
		assertThat(result.getResponse().getHeader(HttpHeaders.LOCATION)).startsWith("/api/diagnoses/");
		assertThat(result.getResponse().getHeader(HttpHeaders.CACHE_CONTROL)).isEqualTo("no-store");
	}

	@Test
	void reusesAnonymousIdFromCookie() {
		UUID anonymousId = UUID.randomUUID();

		assertThat(submit(MET_BODY, anonymousId, newIp())).hasStatus(201);

		assertThat(countFor(anonymousId)).isEqualTo(1);
	}

	@Test
	void ignoresMalformedAnonymousIdCookie() {
		MvcTestResult result = exchange(post(MET_BODY, newIp()).cookie(new Cookie(AnonymousIdCookie.NAME, "1-2-3-4-5")));

		assertThat(result).hasStatus(201);
		assertThat(result.getResponse().getHeader(HttpHeaders.SET_COOKIE)).doesNotContain("=1-2-3-4-5");
	}

	@Test
	void unknownTimeIsNotJudgeable() {
		String body = MET_BODY.replace("\"moderate\":{\"days\":1,\"minutesPerDay\":50}",
				"\"moderate\":{\"days\":1,\"minutesPerDay\":null}");

		MvcTestResult result = submit(body, null, newIp());

		assertThat(result).hasStatus(201);
		assertThat(result).bodyJson().extractingPath("$.aerobic.verdict").isEqualTo("NOT_JUDGEABLE");
		assertThat(result).bodyJson().extractingPath("$.aerobic.notJudgeableReason").isEqualTo("UNKNOWN_TIME");
		assertThat(result).bodyJson().extractingPath("$.aerobic.convertedMinutes").isNull();
		assertThat(result).bodyJson().extractingPath("$.aerobic.moderateMinutes").isNull();
	}

	@Test
	void asksForReviewWhenDailyTotalExceeds960MinutesWithoutUsingToken() {
		UUID anonymousId = UUID.randomUUID();
		String body = overLimitBody(false);

		MvcTestResult result = submit(body, anonymousId, newIp());

		assertThat(result).hasStatus(422);
		assertThat(result).bodyJson().extractingPath("$.code").isEqualTo("DAILY_TOTAL_REVIEW");
		assertThat(result).bodyJson().extractingPath("$.totalMinutesPerDay").isEqualTo(1000);
		assertThat(countFor(anonymousId)).isZero();
		verify(humanVerifier, never()).verify(anyString(), anyString());
	}

	@Test
	void savesConfirmedOverLimitAsNotJudgeable() {
		MvcTestResult result = submit(overLimitBody(true), null, newIp());

		assertThat(result).hasStatus(201);
		assertThat(result).bodyJson().extractingPath("$.aerobic.notJudgeableReason")
			.isEqualTo("DAILY_TOTAL_EXCEEDED");
	}

	@Test
	void rejectsInvalidAnswersWithoutEchoingValues() throws Exception {
		String body = MET_BODY.replace("\"strengthDays\":1", "\"strengthDays\":8")
			.replace("\"walking\":{\"days\":5,", "\"walking\":{\"days\":0,");

		MvcTestResult result = submit(body, null, newIp());

		assertThat(result).hasStatus(400);
		assertThat(result).bodyJson().extractingPath("$.code").isEqualTo("VALIDATION_FAILED");
		assertThat(result).bodyJson().extractingPath("$.fields").asArray()
			.containsExactly("strengthDays", "walking.minutesOnlyWhenActive");
		assertThat(result.getResponse().getContentAsString()).doesNotContain("Exception", "8");
	}

	@Test
	void rejectsMissingAnswer() {
		String body = MET_BODY.replace("\"strengthDays\":1,", "");

		assertThat(submit(body, null, newIp())).hasStatus(400);
	}

	@Test
	void rejectsMalformedJson() throws Exception {
		MvcTestResult result = submit("{\"vigorous\":", null, newIp());

		assertThat(result).hasStatus(400);
		assertThat(result.getResponse().getContentAsString()).doesNotContain("Exception", "jackson");
	}

	@Test
	void rejectsRequestsThatDidNotComeThroughTheProxy() {
		MvcTestResult missing = exchange(mvc.post().uri("/api/diagnoses").contentType(MediaType.APPLICATION_JSON)
			.content(MET_BODY));
		MvcTestResult wrong = exchange(mvc.post().uri("/api/diagnoses").header("X-Proxy-Secret", "guess")
			.contentType(MediaType.APPLICATION_JSON).content(MET_BODY));

		assertThat(missing).hasStatus(403);
		assertThat(wrong).hasStatus(403);
		assertThat(wrong).bodyJson().extractingPath("$.code").isEqualTo("FORBIDDEN");
	}

	@Test
	void rejectsEncodedPathThatSkipsProxyCheck() {
		MvcTestResult encoded = exchange(mvc.post().uri("/%61pi/diagnoses").contentType(MediaType.APPLICATION_JSON)
			.content(MET_BODY));

		assertThat(encoded).hasStatus(403);
		assertThat(exchange(mvc.post().uri("/actuator/health/../../api/diagnoses").contentType(MediaType.APPLICATION_JSON)
			.content(MET_BODY))).hasStatus(403);
	}

	@Test
	void malformedRequestStillHasCode() {
		assertThat(submit("{\"vigorous\":", null, newIp())).bodyJson().extractingPath("$.code").isEqualTo("BAD_REQUEST");
		assertThat(exchange(get("not-a-uuid").cookie(cookie(UUID.randomUUID())))).bodyJson()
			.extractingPath("$.code")
			.isEqualTo("BAD_REQUEST");
	}

	@Test
	void countsFirstSubmissionTowardsIssuedAnonymousId() {
		MvcTestResult first = submit(MET_BODY, null, newIp());
		UUID issued = UUID.fromString(first.getResponse().getCookie(AnonymousIdCookie.NAME).getValue());
		for (int i = 0; i < 2; i++) {
			assertThat(submit(MET_BODY, issued, newIp())).hasStatus(201);
		}

		assertThat(submit(MET_BODY, issued, newIp())).hasStatus(429);
	}

	@Test
	void doesNotSaveWhenHumanVerificationFails() {
		UUID anonymousId = UUID.randomUUID();
		doThrow(new HumanVerificationFailedException()).when(humanVerifier).verify(eq("token"), anyString());

		MvcTestResult result = submit(MET_BODY, anonymousId, newIp());

		assertThat(result).hasStatus(403);
		assertThat(result).bodyJson().extractingPath("$.code").isEqualTo("HUMAN_VERIFICATION_FAILED");
		assertThat(countFor(anonymousId)).isZero();
	}

	@Test
	void reportsUnavailableVerificationAsRetryable() {
		doThrow(new HumanVerificationUnavailableException(new RuntimeException())).when(humanVerifier)
			.verify(anyString(), anyString());

		MvcTestResult result = submit(MET_BODY, null, newIp());

		assertThat(result).hasStatus(503);
		assertThat(result.getResponse().getHeader(HttpHeaders.RETRY_AFTER)).isEqualTo("5");
	}

	@Test
	void passesClientIpFromProxyToHumanVerification() {
		String ip = newIp();

		submit(MET_BODY, null, ip);

		verify(humanVerifier).verify("token", ip);
	}

	@Test
	void limitsSubmissionsPerAnonymousId() {
		UUID anonymousId = UUID.randomUUID();
		for (int i = 0; i < 3; i++) {
			assertThat(submit(MET_BODY, anonymousId, newIp())).hasStatus(201);
		}

		MvcTestResult limited = submit(MET_BODY, anonymousId, newIp());

		assertThat(limited).hasStatus(429);
		assertThat(limited).bodyJson().extractingPath("$.code").isEqualTo("RATE_LIMITED");
		assertThat(Long.parseLong(limited.getResponse().getHeader(HttpHeaders.RETRY_AFTER))).isPositive();
	}

	@Test
	void limitsSubmissionsPerIp() {
		String ip = newIp();
		for (int i = 0; i < 5; i++) {
			assertThat(submit(MET_BODY, null, ip)).hasStatus(201);
		}

		assertThat(submit(MET_BODY, null, ip)).hasStatus(429);
	}

	@Test
	void returnsOwnDiagnosis() {
		UUID anonymousId = UUID.randomUUID();
		String id = idOf(submit(MET_BODY, anonymousId, newIp()));

		MvcTestResult result = exchange(get(id).cookie(cookie(anonymousId)));

		assertThat(result).hasStatus(200);
		assertThat(result).bodyJson().extractingPath("$.id").isEqualTo(id);
		assertThat(result).bodyJson().extractingPath("$.aerobic.convertedMinutes").isEqualTo(170);
		assertThat(result).bodyJson().extractingPath("$.answers.sittingMinutesPerDay").isEqualTo(480);
	}

	@Test
	void hidesOtherPeoplesDiagnosis() {
		String id = idOf(submit(MET_BODY, UUID.randomUUID(), newIp()));

		assertThat(exchange(get(id).cookie(cookie(UUID.randomUUID())))).hasStatus(404);
		assertThat(exchange(get(id))).hasStatus(404);
	}

	@Test
	void rejectsMalformedId() throws Exception {
		MvcTestResult result = exchange(get("not-a-uuid").cookie(cookie(UUID.randomUUID())));

		assertThat(result).hasStatus(400);
		assertThat(result.getResponse().getContentAsString()).doesNotContain("not-a-uuid");
	}

	// 격렬 1일×500분, 중간 1일×500분 → 하루 합계 1000분
	private static String overLimitBody(boolean confirmed) {
		return """
				{"vigorous":{"days":1,"minutesPerDay":500},"moderate":{"days":1,"minutesPerDay":500},
				 "walking":{"days":0},"sittingMinutesPerDay":null,"strengthDays":0,
				 "dailyTotalConfirmed":%s,"turnstileToken":"token"}""".formatted(confirmed);
	}

	private MvcTestResult submit(String body, UUID anonymousId, String ip) {
		MockMvcRequestBuilder request = post(body, ip);
		if (anonymousId != null) {
			request.cookie(cookie(anonymousId));
		}
		return exchange(request);
	}

	private MockMvcRequestBuilder post(String body, String ip) {
		return mvc.post()
			.uri("/api/diagnoses")
			.header("X-Proxy-Secret", SECRET)
			.header("X-Client-IP", ip)
			.contentType(MediaType.APPLICATION_JSON)
			.content(body);
	}

	private MockMvcRequestBuilder get(String id) {
		return mvc.get().uri("/api/diagnoses/" + id).header("X-Proxy-Secret", SECRET);
	}

	private static MvcTestResult exchange(MockMvcRequestBuilder request) {
		return request.exchange();
	}

	private static Cookie cookie(UUID anonymousId) {
		return new Cookie(AnonymousIdCookie.NAME, anonymousId.toString());
	}

	private static String newIp() {
		int n = IP_SEQUENCE.getAndIncrement();
		return "10.0." + (n / 250) + "." + (n % 250 + 1);
	}

	private static String idOf(MvcTestResult result) {
		String location = result.getResponse().getHeader(HttpHeaders.LOCATION);
		return location.substring(location.lastIndexOf('/') + 1);
	}

	private int countFor(UUID anonymousId) {
		return jdbc.sql("select count(*) from diagnosis where anonymous_id = ?").param(anonymousId)
			.query(Integer.class)
			.single();
	}

}
