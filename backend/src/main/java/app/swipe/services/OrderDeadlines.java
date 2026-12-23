package app.swipe.services;

import java.time.Duration;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;

/**
 * Every minute, [T1] cancels the orders no store answered in time ({@code swipe.orders.answer-within}, 8 minutes; for a later time an hour before it), so no
 * customer waits for a store that is not there. Off in tests, which call {@link StoreOrders#cancelUnanswered} themselves.
 */
@Configuration
@EnableScheduling
@ConditionalOnProperty(name = "swipe.orders.deadlines", havingValue = "true", matchIfMissing = true)
class OrderDeadlines {
  private static final Logger log = LoggerFactory.getLogger(OrderDeadlines.class);
  private final StoreOrders orders;
  private final Duration within;

  OrderDeadlines(StoreOrders orders, @Value("${swipe.orders.answer-within:PT8M}") Duration within) {
    this.orders = orders;
    this.within = within;
  }

  @Scheduled(initialDelayString = "PT1M", fixedDelayString = "PT1M")
  void run() {
    int n;
    do {
      n = orders.cancelUnanswered(within);
      if (n > 0) log.info("Cancelled {} orders no store answered in time ({})", n, within);
    } while (n == 50);
  }
}
