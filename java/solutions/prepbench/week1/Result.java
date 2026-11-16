package prepbench.week1;

import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.concurrent.Callable;
import java.util.function.Function;
import java.util.function.Supplier;

/**
 * A sealed {@code Result<T>}: either {@link Ok} holding a non-null value or {@link Err} holding a non-null
 * exception.
 */
public sealed interface Result<T> permits Result.Ok, Result.Err {

    record Ok<T>(T value) implements Result<T> {
        public Ok {
            Objects.requireNonNull(value, "value");
        }
    }

    record Err<T>(Exception error) implements Result<T> {
        public Err {
            Objects.requireNonNull(error, "error");
        }
    }

    static <T> Result<T> ok(T value) {
        return new Ok<>(value);
    }

    static <T> Result<T> err(Exception error) {
        return new Err<>(error);
    }

    static <T> Result<T> of(Callable<T> action) {
        try {
            return ok(action.call());
        } catch (Exception e) {
            return err(e);
        }
    }

    static <T> Result<List<T>> sequence(List<Result<T>> results) {
        List<T> values = new ArrayList<>(results.size());
        for (Result<T> r : results) {
            switch (r) {
                case Ok<T>(T value) -> values.add(value);
                case Err<T>(Exception error) -> { return err(error); }
            }
        }
        return ok(List.copyOf(values));
    }

    default boolean isOk() {
        return switch (this) {
            case Ok<T> ok -> true;
            case Err<T> err -> false;
        };
    }

    default boolean isErr() {
        return !isOk();
    }

    default <U> Result<U> map(Function<? super T, ? extends U> mapper) {
        return switch (this) {
            case Ok<T>(T value) -> ok(mapper.apply(value));
            // Err carries no T, so it is safe to re-type it rather than allocate a new one.
            case Err<T>(Exception error) -> err(error);
        };
    }

    default <U> Result<U> flatMap(Function<? super T, Result<U>> mapper) {
        return switch (this) {
            case Ok<T>(T value) -> mapper.apply(value);
            case Err<T>(Exception error) -> err(error);
        };
    }

    default Result<T> recover(Function<? super Exception, ? extends T> handler) {
        return switch (this) {
            case Ok<T> ok -> ok;
            case Err<T>(Exception error) -> ok(handler.apply(error));
        };
    }

    default T orElse(T fallback) {
        return switch (this) {
            case Ok<T>(T value) -> value;
            case Err<T> err -> fallback;
        };
    }

    default T orElseGet(Supplier<? extends T> fallback) {
        return switch (this) {
            case Ok<T>(T value) -> value;
            case Err<T> err -> fallback.get();
        };
    }

    default <E extends Exception> T orElseThrow(Function<? super Exception, ? extends E> exceptionMapper) throws E {
        return switch (this) {
            case Ok<T>(T value) -> value;
            case Err<T>(Exception error) -> throw exceptionMapper.apply(error);
        };
    }

    default <R> R fold(Function<? super T, ? extends R> onOk, Function<? super Exception, ? extends R> onErr) {
        return switch (this) {
            case Ok<T>(T value) -> onOk.apply(value);
            case Err<T>(Exception error) -> onErr.apply(error);
        };
    }

    default Optional<T> toOptional() {
        return switch (this) {
            case Ok<T>(T value) -> Optional.of(value);
            case Err<T> err -> Optional.empty();
        };
    }
}
