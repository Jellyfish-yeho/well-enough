package dev.haepari.wellenough.diagnosis;

import dev.haepari.wellenough.diagnosis.AerobicResult.Judged;
import dev.haepari.wellenough.diagnosis.AerobicResult.NotJudgeable;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Types;
import java.time.OffsetDateTime;
import java.util.Optional;
import java.util.OptionalInt;
import java.util.UUID;
import org.springframework.jdbc.core.SqlParameterValue;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class DiagnosisRepository {

	private static final String NOT_JUDGEABLE = "NOT_JUDGEABLE";

	private final JdbcClient jdbc;

	private final WhoJudge judge = new WhoJudge();

	public DiagnosisRepository(JdbcClient jdbc) {
		this.jdbc = jdbc;
	}

	public Diagnosis save(UUID anonymousId, DiagnosisEvaluation evaluation) {
		SurveyAnswers answers = evaluation.answers();
		AerobicResult aerobic = evaluation.aerobic();
		record Saved(UUID id, OffsetDateTime createdAt) {
		}
		Saved saved = jdbc.sql("""
				insert into diagnosis (
				    anonymous_id,
				    vigorous_days, vigorous_minutes, moderate_days, moderate_minutes,
				    walking_days, walking_minutes, sitting_minutes, strength_days,
				    aerobic_verdict, not_judgeable_reason, converted_minutes)
				values (
				    :anonymousId,
				    :vigorousDays, :vigorousMinutes, :moderateDays, :moderateMinutes,
				    :walkingDays, :walkingMinutes, :sittingMinutes, :strengthDays,
				    :verdict, :reason, :convertedMinutes)
				returning id, created_at
				""")
			.param("anonymousId", anonymousId)
			.param("vigorousDays", answers.vigorous().days())
			.param("vigorousMinutes", minutes(answers.vigorous().minutesPerDay()))
			.param("moderateDays", answers.moderate().days())
			.param("moderateMinutes", minutes(answers.moderate().minutesPerDay()))
			.param("walkingDays", answers.walking().days())
			.param("walkingMinutes", minutes(answers.walking().minutesPerDay()))
			.param("sittingMinutes", minutes(answers.sittingMinutesPerDay()))
			.param("strengthDays", answers.strengthDays())
			.param("verdict", verdictColumn(aerobic))
			.param("reason", new SqlParameterValue(Types.VARCHAR, reasonColumn(aerobic)))
			.param("convertedMinutes", new SqlParameterValue(Types.INTEGER, convertedColumn(aerobic)))
			.query((rs, rowNum) -> new Saved(rs.getObject("id", UUID.class),
					rs.getObject("created_at", OffsetDateTime.class)))
			.single();
		return new Diagnosis(saved.id(), saved.createdAt().toInstant(), answers, aerobic, evaluation.strength());
	}

	public Optional<Diagnosis> findByIdAndAnonymousId(UUID id, UUID anonymousId) {
		return jdbc.sql("select * from diagnosis where id = :id and anonymous_id = :anonymousId")
			.param("id", id)
			.param("anonymousId", anonymousId)
			.query(this::mapRow)
			.optional();
	}

	private Diagnosis mapRow(ResultSet rs, int rowNum) throws SQLException {
		SurveyAnswers answers = new SurveyAnswers(activity(rs, "vigorous"), activity(rs, "moderate"),
				activity(rs, "walking"), optionalInt(rs, "sitting_minutes"), rs.getInt("strength_days"));
		String verdict = rs.getString("aerobic_verdict");
		AerobicResult aerobic;
		if (NOT_JUDGEABLE.equals(verdict)) {
			aerobic = new NotJudgeable(NotJudgeableReason.valueOf(rs.getString("not_judgeable_reason")));
		}
		else {
			int converted = rs.getInt("converted_minutes");
			aerobic = new Judged(converted, AerobicVerdict.valueOf(verdict), WhoJudge.shortfallMinutes(converted));
		}
		return new Diagnosis(rs.getObject("id", UUID.class),
				rs.getObject("created_at", OffsetDateTime.class).toInstant(), answers, aerobic,
				judge.judgeStrength(answers.strengthDays()));
	}

	private static ActivityAnswer activity(ResultSet rs, String prefix) throws SQLException {
		return new ActivityAnswer(rs.getInt(prefix + "_days"), optionalInt(rs, prefix + "_minutes"));
	}

	private static OptionalInt optionalInt(ResultSet rs, String column) throws SQLException {
		Integer value = rs.getObject(column, Integer.class);
		return value == null ? OptionalInt.empty() : OptionalInt.of(value);
	}

	private static SqlParameterValue minutes(OptionalInt value) {
		return new SqlParameterValue(Types.SMALLINT, value.isPresent() ? value.getAsInt() : null);
	}

	private static String verdictColumn(AerobicResult aerobic) {
		return switch (aerobic) {
			case Judged judged -> judged.verdict().name();
			case NotJudgeable notJudgeable -> NOT_JUDGEABLE;
		};
	}

	private static String reasonColumn(AerobicResult aerobic) {
		return aerobic instanceof NotJudgeable(NotJudgeableReason reason) ? reason.name() : null;
	}

	private static Integer convertedColumn(AerobicResult aerobic) {
		return aerobic instanceof Judged judged ? judged.convertedMinutes() : null;
	}

}
