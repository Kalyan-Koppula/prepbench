package prepbench.week1;

import java.util.List;
import java.util.OptionalInt;

/**
 * Exceptions kata. Part one: a tiny checked-exception hierarchy for integer division, plus the three
 * ways callers usually want failure surfaced (throw, {@code OptionalInt}, default). Part two: a fake
 * {@link AutoCloseable} resource that logs what happens to it, used to prove try-with-resources close order,
 * suppressed exceptions and {@code finally} ordering.
 * <p>
 * Constraints: {@code divide(Integer.MIN_VALUE, -1)} must throw {@link OverflowException} rather than
 * silently returning MIN_VALUE. {@code parseAndDivide} translates {@link NumberFormatException} into a
 * {@link CalculationException} that keeps the original as its cause. {@code Resource.close()} is idempotent.
 * <p>
 * Interview angle: checked vs unchecked, exception translation and chaining, why try-with-resources closes
 * in reverse order, what a suppressed exception is, and what {@code finally} does and does not do.
 */
public final class SafeDivide {

    private SafeDivide() {}

    public static class CalculationException extends Exception {
        public CalculationException(String message) {
            super(message);
        }

        public CalculationException(String message, Throwable cause) {
            super(message, cause);
        }
    }

    public static final class DivisionByZeroException extends CalculationException {
        public DivisionByZeroException(String message) {
            super(message);
        }
    }

    public static final class OverflowException extends CalculationException {
        public OverflowException(String message) {
            super(message);
        }
    }

    /** {@code a / b}; division by zero and MIN_VALUE / -1 are reported as exceptions. */
    public static int divide(int a, int b) throws CalculationException {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }

    /** Same, but failure is an empty OptionalInt; never throws. */
    public static OptionalInt tryDivide(int a, int b) {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }

    public static int divideOrDefault(int a, int b, int fallback) {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }

    /** Parse both operands then divide; bad numbers become CalculationException with the NFE as cause. */
    public static int parseAndDivide(String a, String b) throws CalculationException {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }

    /** Appends {@code "open <name>"} when created, {@code "use <name>"} on use, {@code "close <name>"} once on close. */
    public static final class Resource implements AutoCloseable {
        private final String name;
        private final List<String> log;
        private final boolean failOnClose;
        private boolean closed;

        public Resource(String name, List<String> log, boolean failOnClose) {
            this.name = name;
            this.log = log;
            this.failOnClose = failOnClose;
            // TODO log the open
        }

        /** Throws IllegalStateException once closed. */
        public void use() {
            // TODO
            throw new UnsupportedOperationException("TODO");
        }

        /** Logs once, even if called twice. When {@code failOnClose}, throws IllegalStateException after logging. */
        @Override
        public void close() {
            // TODO
            throw new UnsupportedOperationException("TODO");
        }
    }

    /** Open "a" then "b" in one try-with-resources, use both, return the log. */
    public static List<String> useTwo(List<String> log) {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }

    /**
     * Open resource "r" that fails on close, use it, then throw {@code new DivisionByZeroException("boom")}
     * from inside the try. The caller must see the DivisionByZeroException, with the close failure attached
     * as a suppressed exception.
     */
    public static void failWhileUsing(List<String> log) throws CalculationException {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }

    /**
     * Log "try"; if {@code fail}, throw IllegalStateException inside the try. Catch it, log "catch", return 2.
     * Otherwise return 1. Log "finally" in a finally block. Must not use a return inside finally.
     */
    public static int tryCatchFinally(List<String> log, boolean fail) {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }

    /**
     * Log "try", throw a DivisionByZeroException, catch it as CalculationException, log "catch", rethrow it
     * wrapped in {@code IllegalStateException("wrapped", e)}; log "finally" on the way out.
     */
    public static void rethrowWithFinally(List<String> log) {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }
}
