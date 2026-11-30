package dev.haepari.wellenough.diagnosis.api;

import dev.haepari.wellenough.web.ApiException;
import org.springframework.http.HttpStatus;

/** 진단이 없거나, 다른 사람의 진단이다. 둘을 구분해 알리지 않는다. */
class DiagnosisNotFoundException extends ApiException {

	DiagnosisNotFoundException() {
		super(HttpStatus.NOT_FOUND, "NOT_FOUND", "Diagnosis not found");
	}

}
