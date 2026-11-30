package dev.haepari.wellenough.diagnosis.api;

import dev.haepari.wellenough.abuse.DiagnosisSubmissionGuard;
import dev.haepari.wellenough.abuse.HumanVerifier;
import dev.haepari.wellenough.diagnosis.Diagnosis;
import dev.haepari.wellenough.diagnosis.DiagnosisEvaluation;
import dev.haepari.wellenough.diagnosis.DiagnosisService;
import dev.haepari.wellenough.web.AnonymousIdCookie;
import dev.haepari.wellenough.web.ApiRequestFilter;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import java.net.URI;
import java.util.Optional;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/diagnoses")
class DiagnosisController {

	private final DiagnosisService service;

	private final DiagnosisSubmissionGuard guard;

	private final HumanVerifier humanVerifier;

	private final AnonymousIdCookie anonymousIdCookie;

	DiagnosisController(DiagnosisService service, DiagnosisSubmissionGuard guard, HumanVerifier humanVerifier,
			AnonymousIdCookie anonymousIdCookie) {
		this.service = service;
		this.guard = guard;
		this.humanVerifier = humanVerifier;
		this.anonymousIdCookie = anonymousIdCookie;
	}

	/**
	 * 진단을 판정하고 저장한다. 순서가 중요하다.
	 * <ol>
	 * <li>요청 횟수 확인</li>
	 * <li>판정. 하루 합계 확인이 필요하면 여기서 멈춘다. 사람 확인 토큰은 한 번만 쓸 수 있어서 아직 쓰지 않는다.</li>
	 * <li>사람 확인</li>
	 * <li>저장</li>
	 * </ol>
	 */
	@PostMapping
	ResponseEntity<DiagnosisResponse> create(@Valid @RequestBody DiagnosisRequest request,
			HttpServletRequest httpRequest, HttpServletResponse httpResponse) {
		Optional<UUID> existingId = anonymousIdCookie.resolve(httpRequest);
		String clientIp = ApiRequestFilter.clientIp(httpRequest);
		guard.checkRateLimit(clientIp, existingId);
		DiagnosisEvaluation evaluation = service.evaluate(request.toAnswers(), request.confirmsDailyTotal());
		humanVerifier.verify(request.turnstileToken(), clientIp);
		UUID anonymousId = existingId.orElseGet(UUID::randomUUID);
		Diagnosis diagnosis = service.save(anonymousId, evaluation);
		anonymousIdCookie.write(httpResponse, anonymousId);
		return ResponseEntity.created(URI.create("/api/diagnoses/" + diagnosis.id()))
			.body(DiagnosisResponse.from(diagnosis));
	}

	@GetMapping("/{id}")
	DiagnosisResponse get(@PathVariable UUID id, HttpServletRequest httpRequest) {
		return anonymousIdCookie.resolve(httpRequest)
			.flatMap(anonymousId -> service.find(id, anonymousId))
			.map(DiagnosisResponse::from)
			.orElseThrow(DiagnosisNotFoundException::new);
	}

}
