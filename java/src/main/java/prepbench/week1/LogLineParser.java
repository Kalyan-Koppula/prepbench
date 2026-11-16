package prepbench.week1;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Stream;

/**
 * Parse log lines shaped like {@code 2026-11-16T10:00:00Z level=ERROR service=api msg=Connection refused}
 * into an immutable record, then answer questions over a list of them with streams.
 * <p>
 * Constraints: {@code parse} never throws on bad input (it returns {@link Optional#empty()}); the message is
 * everything after {@code msg=} and may contain spaces or be empty; the level is case-sensitive. Build the
 * aggregations with {@code Collectors.groupingBy}, {@code counting}, {@code Comparator} chains and
 * {@code Stream.min/max}; no hand-rolled loops.
 * <p>
 * Interview angle: records vs classes, why {@code Optional} and not null, the Collectors you reach for
 * without looking them up, and deterministic tie-breaking when ranking.
 */
public final class LogLineParser {

    private LogLineParser() {}

    public enum Level { DEBUG, INFO, WARN, ERROR }

    /** One parsed line. Records give you the constructor, accessors, equals/hashCode and toString for free. */
    public record LogLine(Instant timestamp, Level level, String service, String message) {}

    /**
     * Parse one line. Returns empty when the line does not have exactly the shape
     * {@code <ISO-8601 instant> level=<LEVEL> service=<name> msg=<rest of line>}.
     */
    public static Optional<LogLine> parse(String line) {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }

    /** Parse every line, silently skipping the malformed ones; preserves input order. */
    public static List<LogLine> parseAll(Stream<String> lines) {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }

    /** How many lines per level. Levels that never occur are absent from the map. */
    public static Map<Level, Long> countByLevel(List<LogLine> lines) {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }

    /**
     * The {@code n} services with the most ERROR lines, most errors first; ties broken by service name
     * ascending. Services with no errors are not included, so the list may be shorter than {@code n}.
     */
    public static List<String> topServicesByErrors(List<LogLine> lines, int n) {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }

    /** Timestamp of the earliest line, or empty for no lines. */
    public static Optional<Instant> earliest(List<LogLine> lines) {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }

    /** Timestamp of the latest line, or empty for no lines. */
    public static Optional<Instant> latest(List<LogLine> lines) {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }
}
