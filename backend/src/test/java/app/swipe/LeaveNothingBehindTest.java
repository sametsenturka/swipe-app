package app.swipe;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

/** Which databases may be emptied after the tests. */
class LeaveNothingBehindTest {
  @Test
  void onlyTheTestDatabaseOnThisMachine() {
    assertTrue(LeaveNothingBehind.mayEmpty("swipe_test", true));
    assertFalse(LeaveNothingBehind.mayEmpty("swipe_test", false));
    for (String name : new String[] {null, "", "swipe", "SWIPE_TEST", "swipe_test2", "postgres"}) assertFalse(LeaveNothingBehind.mayEmpty(name, true), name);
  }
}
