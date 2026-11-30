package dev.haepari.wellenough;

import static org.assertj.core.api.Assertions.assertThat;

import com.zaxxer.hikari.HikariDataSource;
import javax.sql.DataSource;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;

/**
 * Railway Serverless에서 서버가 잠들 수 있도록, 쉬는 DB 연결을 남겨 두지 않는지 확인한다.
 *
 * @see <a href="https://docs.railway.com/reference/app-sleeping">Railway Serverless</a>
 */
@SpringBootTest
@Import(TestcontainersConfiguration.class)
class DatabasePoolTests {

	@Autowired
	private DataSource dataSource;

	@Test
	void closesIdleConnectionsSoServerCanSleep() {
		HikariDataSource hikari = (HikariDataSource) dataSource;

		assertThat(hikari.getMinimumIdle()).isZero();
		assertThat(hikari.getIdleTimeout()).isEqualTo(60_000);
		assertThat(hikari.getConnectionTimeout()).isEqualTo(5_000);
		assertThat(hikari.getMaximumPoolSize()).isEqualTo(5);
	}

}
