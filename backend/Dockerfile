# 백엔드 운영 이미지. Railway가 이 파일로 빌드한다.
# 1단계에서 jar를 만들고, 2단계에는 실행에 필요한 것만 담는다.

FROM eclipse-temurin:25-jdk AS build
WORKDIR /workspace

# 의존성은 자주 바뀌지 않으므로 먼저 받아 두면 코드만 바뀐 빌드가 빨라진다.
COPY gradlew settings.gradle build.gradle ./
COPY gradle gradle
RUN chmod +x gradlew && ./gradlew dependencies --no-daemon --console=plain -q > /dev/null

COPY src src
# 테스트는 CI에서 이미 실행한다. 여기서는 jar만 만든다.
RUN ./gradlew bootJar --no-daemon --console=plain -x test \
 && java -Djarmode=tools -jar build/libs/backend-0.0.1-SNAPSHOT.jar extract --layers --launcher --destination extracted

FROM eclipse-temurin:25-jre
WORKDIR /app

# 관리자(root)가 아닌 계정으로 실행한다.
RUN groupadd --system app && useradd --system --gid app --no-create-home app

# Spring Boot가 나눈 층 순서대로 복사한다. 자주 바뀌는 앱 코드가 마지막이다.
COPY --from=build /workspace/extracted/dependencies/ ./
COPY --from=build /workspace/extracted/spring-boot-loader/ ./
COPY --from=build /workspace/extracted/snapshot-dependencies/ ./
COPY --from=build /workspace/extracted/application/ ./

USER app

# 컨테이너 메모리의 75%까지만 힙으로 쓰고, 메모리가 모자라면 바로 종료해 재시작되게 한다.
ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=75 -XX:+ExitOnOutOfMemoryError"

# Railway는 PORT 환경변수로 포트를 알려준다(application.yaml에서 읽는다).
EXPOSE 8080
ENTRYPOINT ["java", "org.springframework.boot.loader.launch.JarLauncher"]
