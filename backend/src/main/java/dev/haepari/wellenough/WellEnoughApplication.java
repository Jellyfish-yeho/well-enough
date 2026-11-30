package dev.haepari.wellenough;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

@SpringBootApplication
@ConfigurationPropertiesScan
public class WellEnoughApplication {

	public static void main(String[] args) {
		SpringApplication.run(WellEnoughApplication.class, args);
	}

}
