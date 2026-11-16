package prepbench.week1;

import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.concurrent.Callable;
import java.util.function.Function;
import java.util.function.Supplier;

/**
 * A sealed {@code Result<T>}: either {@link Ok} holding a non-null value or {@link Err} holding a non-null
 * exception. Think of it as a synchronous Promise that has already settled.
 * <p>
 * Constraints: implement every method with a pattern-matching {@code switch} over {@code this} (no
 * {@code instanceof} chains, no {@code default} branch; the compiler must prove exhaustiveness).
 * {@code ok(null)} and {@code err(null)} throw {@link NullPointerException}. Mapper functions that throw
 * propagate their exception, like {@code Optional.map}; only {@link #of(Callable)} catches.
 * <p>
 * Interview angle: sealed hierarchies + records + switch patterns are "modern Java" bingo; the bounded
 * generic on {@link #orElseThrow(Function)} is the same trick {@code Optional.orElseThrow} uses.
 */
public sealed interface Result<T> permits Result.Ok, Result.Err {

    record Ok<T>(T value) implements Result<T> {
        public Ok {
            // TODO validate
        }
    }

    record Err<T>(Exception error) implements Result<T> {
        public Err {
            // TODO validate
        }
    }

    static <T> Result<T> ok(T value) {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }

    static <T> Result<T> err(Exception error) {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }

    /** Run {@code action}; its return value becomes Ok, any exception it throws becomes Err. */
    static <T> Result<T> of(Callable<T> action) {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }

    /** All Ok -> Ok of the values in order; otherwise the first Err encountered (like Promise.all). */
    static <T> Result<List<T>> sequence(List<Result<T>> results) {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }

    default boolean isOk() {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }

    default boolean isErr() {
        return !isOk();
    }

    default <U> Result<U> map(Function<? super T, ? extends U> mapper) {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }

    default <U> Result<U> flatMap(Function<? super T, Result<U>> mapper) {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }

    /** Turn an Err back into an Ok; Ok passes through untouched. */
    default Result<T> recover(Function<? super Exception, ? extends T> handler) {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }

    default T orElse(T fallback) {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }

    default T orElseGet(Supplier<? extends T> fallback) {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }

    /**
     * The value, or throw whatever {@code exceptionMapper} builds from the error. The type parameter lets
     * callers throw a checked exception without the method declaring {@code throws Exception}.
     */
    default <E extends Exception> T orElseThrow(Function<? super Exception, ? extends E> exceptionMapper) throws E {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }

    /** Collapse both branches to one value. */
    default <R> R fold(Function<? super T, ? extends R> onOk, Function<? super Exception, ? extends R> onErr) {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }

    default Optional<T> toOptional() {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }
}
