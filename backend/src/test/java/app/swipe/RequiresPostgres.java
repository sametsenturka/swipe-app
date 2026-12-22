package app.swipe;

import java.sql.Connection;
import java.sql.DriverManager;
import java.util.Properties;
import org.junit.jupiter.api.extension.ConditionEvaluationResult;
import org.junit.jupiter.api.extension.ExecutionCondition;
import org.junit.jupiter.api.extension.ExtensionContext;

/**
 * Skips PostgreSQL-backed {@code @SpringBootTest} classes before Spring loads the
 * {@code ApplicationContext} when the test database is not reachable.
 * Set {@code REQUIRE_POSTGRES=true} or {@code -Dswipe.test.require-postgres=true} in CI to fail instead.
 */
public class RequiresPostgres implements ExecutionCondition {
  private static final String DEFAULT_URL = "jdbc:postgresql://localhost:5432/swipe_test";
  private static final String DEFAULT_USER = "swipe";
  private static final String DEFAULT_PASSWORD = "swipe";
  private static volatile ConditionEvaluationResult cached;

  @Override
  public ConditionEvaluationResult evaluateExecutionCondition(ExtensionContext context) {
    ConditionEvaluationResult result = cached;
    if (result == null) {
      result = check();
      cached = result;
    }
    return result;
  }

  private static ConditionEvaluationResult check() {
    String require = setting("swipe.test.require-postgres", "REQUIRE_POSTGRES", "false");
    if ("true".equalsIgnoreCase(require)) {
      return ConditionEvaluationResult.enabled("REQUIRE_POSTGRES is true");
    }
    String url = setting("spring.datasource.url", "TEST_DATABASE_URL", DEFAULT_URL);
    if (!url.startsWith("jdbc:postgresql:")) {
      return ConditionEvaluationResult.enabled("Non-PostgreSQL test datasource configured: " + url);
    }
    String user = setting("spring.datasource.username", "TEST_DATABASE_USER", DEFAULT_USER);
    String password = setting("spring.datasource.password", "TEST_DATABASE_PASSWORD", DEFAULT_PASSWORD);
    Properties props = new Properties();
    props.setProperty("user", user);
    props.setProperty("password", password);
    props.setProperty("connectTimeout", "2");
    props.setProperty("socketTimeout", "2");
    try (Connection ignored = DriverManager.getConnection(url, props)) {
      return ConditionEvaluationResult.enabled("PostgreSQL test database reachable at " + url);
    } catch (Exception e) {
      String reason = e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage().replaceAll("\\s+", " ").trim();
      return ConditionEvaluationResult.disabled(
          "Skipping PostgreSQL integration test: cannot connect to " + url + " (" + reason + "). "
              + "Start local PostgreSQL with database 'swipe_test' or set TEST_DATABASE_URL, "
              + "TEST_DATABASE_USER, and TEST_DATABASE_PASSWORD.");
    }
  }

  private static String setting(String sysProp, String envVar, String fallback) {
    String prop = System.getProperty(sysProp);
    if (prop != null && !prop.isBlank()) return prop;
    String envProp = System.getProperty(envVar);
    if (envProp != null && !envProp.isBlank()) return envProp;
    String env = System.getenv(envVar);
    if (env != null && !env.isBlank()) return env;
    return fallback;
  }
}
