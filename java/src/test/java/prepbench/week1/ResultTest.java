package prepbench.week1;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.io.IOException;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.Test;
import prepbench.week1.Result.Err;
import prepbench.week1.Result.Ok;

class ResultTest {

    private static final IllegalStateException BOOM = new IllegalStateException("boom");

    @Test
    void okAndErrReportTheirKind() {
        assertTrue(Result.ok(1).isOk());
        assertFalse(Result.ok(1).isErr());
        assertTrue(Result.err(BOOM).isErr());
        assertFalse(Result.err(BOOM).isOk());
    }

    @Test
    void okAndErrRejectNull() {
        assertThrows(NullPointerException.class, () -> Result.ok(null));
        assertThrows(NullPointerException.class, () -> Result.err(null));
        assertThrows(NullPointerException.class, () -> new Ok<>(null));
        assertThrows(NullPointerException.class, () -> new Err<>(null));
    }

    @Test
    void recordsGiveStructuralEquality() {
        assertEquals(Result.ok("a"), Result.ok("a"));
        assertEquals(Result.ok("a").hashCode(), Result.ok("a").hashCode());
        assertNotEquals(Result.ok("a"), Result.ok("b"));
        assertEquals(Result.err(BOOM), Result.err(BOOM));
        assertNotEquals(Result.ok("a"), Result.err(BOOM));
    }

    @Test
    void ofCapturesValueOrException() {
        assertEquals(Result.ok(42), Result.of(() -> 42));

        Result<Integer> checked = Result.of(() -> { throw new IOException("disk"); });
        assertInstanceOf(Err.class, checked);
        assertInstanceOf(IOException.class, ((Err<Integer>) checked).error());

        Result<Integer> unchecked = Result.of(() -> Integer.parseInt("x"));
        assertInstanceOf(NumberFormatException.class, ((Err<Integer>) unchecked).error());
    }

    @Test
    void mapTransformsOkOnly() {
        assertEquals(Result.ok(4), Result.ok("four").map(String::length));
        AtomicInteger calls = new AtomicInteger();
        Result<Integer> err = Result.<String>err(BOOM).map(s -> calls.incrementAndGet());
        assertTrue(err.isErr());
        assertSame(BOOM, ((Err<Integer>) err).error());
        assertEquals(0, calls.get(), "mapper must not run on Err");
    }

    @Test
    void mapperExceptionsPropagateLikeOptional() {
        IllegalArgumentException thrown = assertThrows(IllegalArgumentException.class,
                () -> Result.ok(1).map(i -> { throw new IllegalArgumentException("no"); }));
        assertEquals("no", thrown.getMessage());
    }

    @Test
    void flatMapChainsAndShortCircuits() {
        Result<Integer> parsed = Result.ok("21").flatMap(s -> Result.of(() -> Integer.parseInt(s)));
        assertEquals(Result.ok(21), parsed);
        assertEquals(Result.ok(42), parsed.flatMap(i -> Result.ok(i * 2)));

        Result<Integer> bad = Result.ok("x").flatMap(s -> Result.of(() -> Integer.parseInt(s)));
        assertTrue(bad.isErr());
        AtomicInteger calls = new AtomicInteger();
        Result<Integer> still = bad.flatMap(i -> Result.ok(calls.incrementAndGet()));
        assertTrue(still.isErr());
        assertEquals(0, calls.get());
    }

    @Test
    void recoverTurnsErrIntoOk() {
        assertEquals(Result.ok(-1), Result.<Integer>err(BOOM).recover(e -> -1));
        Result<Integer> ok = Result.ok(7);
        assertSame(ok, ok.recover(e -> 0));
    }

    @Test
    void orElseAndOrElseGet() {
        assertEquals(1, Result.ok(1).orElse(9));
        assertEquals(9, Result.<Integer>err(BOOM).orElse(9));
        AtomicInteger calls = new AtomicInteger();
        assertEquals(1, Result.ok(1).orElseGet(() -> calls.incrementAndGet() + 100));
        assertEquals(0, calls.get(), "supplier is lazy");
        assertEquals(101, Result.<Integer>err(BOOM).orElseGet(() -> calls.incrementAndGet() + 100));
    }

    @Test
    void orElseThrowCanThrowACheckedTypeChosenByCaller() throws IOException {
        // Compiles with "throws IOException" only: E is inferred from the mapper.
        assertEquals("v", Result.ok("v").orElseThrow(e -> new IOException("wrapped", e)));
        IOException thrown = assertThrows(IOException.class,
                () -> Result.<String>err(BOOM).orElseThrow(e -> new IOException("wrapped", e)));
        assertSame(BOOM, thrown.getCause());
    }

    @Test
    void orElseThrowWithUncheckedNeedsNoThrowsClause() {
        assertThrows(IllegalStateException.class, () -> Result.<String>err(BOOM).orElseThrow(e -> (RuntimeException) e));
    }

    @Test
    void foldCollapsesBothBranches() {
        assertEquals("ok:5", Result.ok(5).fold(v -> "ok:" + v, e -> "err:" + e.getMessage()));
        assertEquals("err:boom", Result.<Integer>err(BOOM).fold(v -> "ok:" + v, e -> "err:" + e.getMessage()));
    }

    @Test
    void toOptionalDropsTheError() {
        assertEquals(Optional.of(3), Result.ok(3).toOptional());
        assertEquals(Optional.empty(), Result.err(BOOM).toOptional());
    }

    @Test
    void sequenceCollectsValuesOrFirstError() {
        assertEquals(Result.ok(List.of(1, 2, 3)), Result.sequence(List.of(Result.ok(1), Result.ok(2), Result.ok(3))));
        assertEquals(Result.ok(List.of()), Result.sequence(List.of()));

        IOException first = new IOException("first");
        IOException second = new IOException("second");
        Result<List<Integer>> failed = Result.sequence(List.of(Result.ok(1), Result.err(first), Result.err(second)));
        assertSame(first, ((Err<List<Integer>>) failed).error());
    }

    @Test
    void callersCanPatternMatchExhaustively() {
        Result<Integer> r = Result.of(() -> 10 / 2);
        String described = switch (r) {
            case Ok<Integer>(Integer v) -> "value " + v;
            case Err<Integer>(Exception e) -> "error " + e.getClass().getSimpleName();
        };
        assertEquals("value 5", described);

        Result<Integer> failed = Result.of(() -> 10 / 0);
        String describedFailure = switch (failed) {
            case Ok<Integer>(Integer v) -> "value " + v;
            case Err<Integer>(Exception e) -> "error " + e.getClass().getSimpleName();
        };
        assertEquals("error ArithmeticException", describedFailure);
    }
}
