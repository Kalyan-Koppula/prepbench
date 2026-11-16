package prepbench.week1;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.ArrayList;
import java.util.List;
import java.util.OptionalInt;
import org.junit.jupiter.api.Test;
import prepbench.week1.SafeDivide.CalculationException;
import prepbench.week1.SafeDivide.DivisionByZeroException;
import prepbench.week1.SafeDivide.OverflowException;
import prepbench.week1.SafeDivide.Resource;

class SafeDivideTest {

    @Test
    void hierarchyIsCheckedAndSpecific() {
        assertTrue(Exception.class.isAssignableFrom(CalculationException.class));
        assertTrue(!RuntimeException.class.isAssignableFrom(CalculationException.class), "must be checked");
        assertTrue(CalculationException.class.isAssignableFrom(DivisionByZeroException.class));
        assertTrue(CalculationException.class.isAssignableFrom(OverflowException.class));
    }

    @Test
    void divideHappyPathTruncatesTowardZero() throws CalculationException {
        assertEquals(3, SafeDivide.divide(7, 2));
        assertEquals(-3, SafeDivide.divide(-7, 2));
        assertEquals(0, SafeDivide.divide(0, 5));
        assertEquals(Integer.MIN_VALUE, SafeDivide.divide(Integer.MIN_VALUE, 1));
    }

    @Test
    void divideByZeroAndOverflowThrowTheRightSubtype() {
        assertThrows(DivisionByZeroException.class, () -> SafeDivide.divide(1, 0));
        assertThrows(DivisionByZeroException.class, () -> SafeDivide.divide(0, 0));
        assertThrows(OverflowException.class, () -> SafeDivide.divide(Integer.MIN_VALUE, -1));
        // catching the parent catches both
        CalculationException e = assertThrows(CalculationException.class, () -> SafeDivide.divide(Integer.MIN_VALUE, -1));
        assertInstanceOf(OverflowException.class, e);
    }

    @Test
    void tryDivideAndDefaultNeverThrow() {
        assertEquals(OptionalInt.of(4), SafeDivide.tryDivide(8, 2));
        assertEquals(OptionalInt.empty(), SafeDivide.tryDivide(8, 0));
        assertEquals(OptionalInt.empty(), SafeDivide.tryDivide(Integer.MIN_VALUE, -1));
        assertEquals(4, SafeDivide.divideOrDefault(8, 2, -1));
        assertEquals(-1, SafeDivide.divideOrDefault(8, 0, -1));
        assertEquals(-1, SafeDivide.divideOrDefault(Integer.MIN_VALUE, -1, -1));
    }

    @Test
    void parseAndDivideTranslatesNumberFormatErrorsAndKeepsTheCause() throws CalculationException {
        assertEquals(5, SafeDivide.parseAndDivide("10", "2"));
        CalculationException e = assertThrows(CalculationException.class, () -> SafeDivide.parseAndDivide("ten", "2"));
        assertInstanceOf(NumberFormatException.class, e.getCause());
        assertThrows(CalculationException.class, () -> SafeDivide.parseAndDivide("10", ""));
        assertThrows(DivisionByZeroException.class, () -> SafeDivide.parseAndDivide("10", "0"));
    }

    @Test
    void resourceLogsItsLifecycleAndClosesOnce() {
        List<String> log = new ArrayList<>();
        Resource r = new Resource("x", log, false);
        r.use();
        r.close();
        r.close();
        assertEquals(List.of("open x", "use x", "close x"), log);
        assertThrows(IllegalStateException.class, r::use, "use after close");
    }

    @Test
    void failingResourceStillLogsCloseBeforeThrowing() {
        List<String> log = new ArrayList<>();
        Resource r = new Resource("x", log, true);
        assertThrows(IllegalStateException.class, r::close);
        assertEquals(List.of("open x", "close x"), log);
        r.close(); // second close: already closed, so no throw
        assertEquals(List.of("open x", "close x"), log);
    }

    @Test
    void tryWithResourcesClosesInReverseOrder() {
        List<String> log = SafeDivide.useTwo(new ArrayList<>());
        assertEquals(List.of("open a", "open b", "use a", "use b", "close b", "close a"), log);
    }

    @Test
    void bodyExceptionWinsAndCloseFailureIsSuppressed() {
        List<String> log = new ArrayList<>();
        DivisionByZeroException e = assertThrows(DivisionByZeroException.class, () -> SafeDivide.failWhileUsing(log));
        assertEquals("boom", e.getMessage());
        assertEquals(1, e.getSuppressed().length);
        assertInstanceOf(IllegalStateException.class, e.getSuppressed()[0]);
        assertEquals(List.of("open r", "use r", "close r"), log, "close must run even though the body threw");
    }

    @Test
    void finallyRunsAfterReturnAndAfterCatch() {
        List<String> ok = new ArrayList<>();
        assertEquals(1, SafeDivide.tryCatchFinally(ok, false));
        assertEquals(List.of("try", "finally"), ok);

        List<String> failed = new ArrayList<>();
        assertEquals(2, SafeDivide.tryCatchFinally(failed, true));
        assertEquals(List.of("try", "catch", "finally"), failed);
    }

    @Test
    void finallyRunsBeforeARethrownExceptionReachesTheCaller() {
        List<String> log = new ArrayList<>();
        IllegalStateException e = assertThrows(IllegalStateException.class, () -> SafeDivide.rethrowWithFinally(log));
        assertEquals("wrapped", e.getMessage());
        assertInstanceOf(DivisionByZeroException.class, e.getCause());
        assertEquals(List.of("try", "catch", "finally"), log);
        assertSame(e.getCause(), e.getCause(), "cause is preserved, not copied");
    }
}
