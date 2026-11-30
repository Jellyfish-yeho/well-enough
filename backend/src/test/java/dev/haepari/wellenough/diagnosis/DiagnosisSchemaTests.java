package dev.haepari.wellenough.diagnosis;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import dev.haepari.wellenough.TestcontainersConfiguration;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;

/** DB가 잘못된 진단을 직접 거부하는지 확인한다. 애플리케이션 검증이 빠져도 마지막 방어선이 된다. */
@SpringBootTest
@Import(TestcontainersConfiguration.class)
@Transactional
class DiagnosisSchemaTests {

	@Autowired
	private JdbcClient jdbc;

	@Test
	void migrationIsApplied() {
		String version = jdbc.sql("select max(version) from flyway_schema_history where success")
			.query(String.class)
			.single();

		assertThat(version).isNotBlank();
	}

	@Test
	void acceptsValidDiagnosis() {
		UUID id = insert(validRow());

		assertThat(id).isNotNull();
		assertThat(jdbc.sql("select created_at is not null from diagnosis where id = ?").param(id)
			.query(Boolean.class)
			.single()).isTrue();
	}

	@Test
	void acceptsNotJudgeableWithoutConvertedMinutes() {
		Map<String, Object> row = validRow();
		row.put("vigorous_minutes", null);
		row.put("aerobic_verdict", "NOT_JUDGEABLE");
		row.put("not_judgeable_reason", "UNKNOWN_TIME");
		row.put("converted_minutes", null);

		assertThat(insert(row)).isNotNull();
	}

	@Test
	void rejectsDaysOutOfRange() {
		Map<String, Object> row = validRow();
		row.put("strength_days", 8);

		assertRejected(row);
	}

	@Test
	void rejectsMinutesOutOfRange() {
		Map<String, Object> row = validRow();
		row.put("sitting_minutes", 1441);

		assertRejected(row);
	}

	@Test
	void rejectsMinutesWhenActivityWasNotDone() {
		Map<String, Object> row = validRow();
		row.put("walking_days", 0);
		row.put("walking_minutes", 30);

		assertRejected(row);
	}

	@Test
	void rejectsUnknownVerdict() {
		Map<String, Object> row = validRow();
		row.put("aerobic_verdict", "GOOD");

		assertRejected(row);
	}

	@Test
	void rejectsJudgedResultWithoutConvertedMinutes() {
		Map<String, Object> row = validRow();
		row.put("converted_minutes", null);

		assertRejected(row);
	}

	@Test
	void rejectsNotJudgeableWithConvertedMinutes() {
		Map<String, Object> row = validRow();
		row.put("aerobic_verdict", "NOT_JUDGEABLE");
		row.put("not_judgeable_reason", "UNKNOWN_TIME");

		assertRejected(row);
	}

	@Test
	void rejectsNotJudgeableWithoutReason() {
		Map<String, Object> row = validRow();
		row.put("aerobic_verdict", "NOT_JUDGEABLE");
		row.put("converted_minutes", null);

		assertRejected(row);
	}

	@Test
	void rejectsReasonOnJudgedResult() {
		Map<String, Object> row = validRow();
		row.put("not_judgeable_reason", "UNKNOWN_TIME");

		assertRejected(row);
	}

	private static Map<String, Object> validRow() {
		Map<String, Object> row = new LinkedHashMap<>();
		row.put("anonymous_id", UUID.randomUUID());
		row.put("vigorous_days", 2);
		row.put("vigorous_minutes", 30);
		row.put("moderate_days", 1);
		row.put("moderate_minutes", 50);
		row.put("walking_days", 5);
		row.put("walking_minutes", 20);
		row.put("sitting_minutes", 480);
		row.put("strength_days", 1);
		row.put("aerobic_verdict", "UNDER");
		row.put("not_judgeable_reason", null);
		row.put("converted_minutes", 170);
		return row;
	}

	private UUID insert(Map<String, Object> row) {
		String columns = String.join(", ", row.keySet());
		String values = String.join(", ", row.keySet().stream().map(column -> ":" + column).toList());
		return jdbc.sql("insert into diagnosis (" + columns + ") values (" + values + ") returning id")
			.params(row)
			.query(UUID.class)
			.single();
	}

	private void assertRejected(Map<String, Object> row) {
		assertThatThrownBy(() -> insert(row)).isInstanceOf(DataIntegrityViolationException.class);
	}

}
