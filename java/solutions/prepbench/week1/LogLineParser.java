package prepbench.week1;

import java.time.Instant;
import java.time.format.DateTimeParseException;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/**
 * Parse log lines shaped like {@code 2026-11-16T10:00:00Z level=ERROR service=api msg=Connection refused}
 * into an immutable record, then answer questions over a list of them with streams.
 */
public final class LogLineParser {

    private LogLineParser() {}

    public enum Level { DEBUG, INFO, WARN, ERROR }

    public record LogLine(Instant timestamp, Level level, String service, String message) {}

    public static Optional<LogLine> parse(String line) {
        if (line == null) return Optional.empty();
        // Limit 4 keeps the message intact even when it contains spaces.
        String[] parts = line.split(" ", 4);
        if (parts.length != 4
                || !parts[1].startsWith("level=")
                || !parts[2].startsWith("service=")
                || !parts[3].startsWith("msg=")) {
            return Optional.empty();
        }
        String service = parts[2].substring("service=".length());
        if (service.isEmpty()) return Optional.empty();
        try {
            Instant ts = Instant.parse(parts[0]);
            Level level = Level.valueOf(parts[1].substring("level=".length()));
            return Optional.of(new LogLine(ts, level, service, parts[3].substring("msg=".length())));
        } catch (DateTimeParseException | IllegalArgumentException e) {
            return Optional.empty();
        }
    }

    public static List<LogLine> parseAll(Stream<String> lines) {
        return lines.map(LogLineParser::parse).flatMap(Optional::stream).toList();
    }

    public static Map<Level, Long> countByLevel(List<LogLine> lines) {
        return lines.stream().collect(Collectors.groupingBy(
                LogLine::level, () -> new EnumMap<>(Level.class), Collectors.counting()));
    }

    public static List<String> topServicesByErrors(List<LogLine> lines, int n) {
        Map<String, Long> errors = lines.stream()
                .filter(l -> l.level() == Level.ERROR)
                .collect(Collectors.groupingBy(LogLine::service, Collectors.counting()));
        return errors.entrySet().stream()
                .sorted(Comparator.comparing(Map.Entry<String, Long>::getValue).reversed()
                        .thenComparing(Map.Entry::getKey))
                .limit(n)
                .map(Map.Entry::getKey)
                .toList();
    }

    public static Optional<Instant> earliest(List<LogLine> lines) {
        return lines.stream().map(LogLine::timestamp).min(Comparator.naturalOrder());
    }

    public static Optional<Instant> latest(List<LogLine> lines) {
        return lines.stream().map(LogLine::timestamp).max(Comparator.naturalOrder());
    }
}
