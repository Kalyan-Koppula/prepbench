package prepbench.week1;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import prepbench.week1.LogLineParser.Level;
import prepbench.week1.LogLineParser.LogLine;

class LogLineParserTest {

    private static final List<String> RAW = List.of(
            "2026-11-16T10:00:00Z level=INFO service=api msg=started",
            "2026-11-16T10:00:01Z level=ERROR service=api msg=Connection refused",
            "2026-11-16T09:59:59Z level=ERROR service=db msg=timeout after 30s",
            "2026-11-16T10:00:02Z level=WARN service=api msg=slow query",
            "this is not a log line",
            "2026-11-16T10:00:03Z level=ERROR service=auth msg=",
            "2026-11-16T10:00:04Z level=ERROR service=db msg=disk full",
            "2026-11-16T10:00:05Z level=DEBUG service=cache msg=hit ratio=0.9");

    private static List<LogLine> lines() {
        return LogLineParser.parseAll(RAW.stream());
    }

    @Test
    void parsesAWellFormedLineIntoARecord() {
        Optional<LogLine> parsed = LogLineParser.parse("2026-11-16T10:00:01Z level=ERROR service=api msg=Connection refused");
        assertTrue(parsed.isPresent());
        LogLine line = parsed.get();
        assertEquals(Instant.parse("2026-11-16T10:00:01Z"), line.timestamp());
        assertEquals(Level.ERROR, line.level());
        assertEquals("api", line.service());
        assertEquals("Connection refused", line.message());
    }

    @Test
    void messageKeepsEqualsSignsAndMayBeEmpty() {
        assertEquals("hit ratio=0.9", LogLineParser.parse(RAW.get(7)).orElseThrow().message());
        assertEquals("", LogLineParser.parse(RAW.get(5)).orElseThrow().message());
    }

    @Test
    void recordEqualityIsStructural() {
        LogLine a = LogLineParser.parse(RAW.get(1)).orElseThrow();
        LogLine b = LogLineParser.parse(RAW.get(1)).orElseThrow();
        assertEquals(a, b);
        assertEquals(a.hashCode(), b.hashCode());
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "",
            "this is not a log line",
            "2026-11-16T10:00:00Z level=INFO service=api",
            "2026-11-16T10:00:00Z level=INFO service=api message=x",
            "2026-11-16T10:00:00Z lvl=INFO service=api msg=x",
            "2026-11-16T10:00:00Z level=info service=api msg=x",
            "2026-11-16T10:00:00Z level=FATAL service=api msg=x",
            "2026-11-16T10:00:00Z level=INFO service= msg=x",
            "2026-11-16 10:00:00 level=INFO service=api msg=x",
            "yesterday level=INFO service=api msg=x",
            "level=INFO service=api msg=x 2026-11-16T10:00:00Z"
    })
    void malformedLinesReturnEmptyInsteadOfThrowing(String raw) {
        assertEquals(Optional.empty(), LogLineParser.parse(raw));
    }

    @Test
    void nullLineReturnsEmpty() {
        assertEquals(Optional.empty(), LogLineParser.parse(null));
    }

    @Test
    void parseAllSkipsMalformedAndPreservesOrder() {
        List<LogLine> parsed = lines();
        assertEquals(7, parsed.size());
        assertEquals(List.of("api", "api", "db", "api", "auth", "db", "cache"),
                parsed.stream().map(LogLine::service).toList());
    }

    @Test
    void parseAllOfEmptyStreamIsEmptyList() {
        assertEquals(List.of(), LogLineParser.parseAll(Stream.empty()));
    }

    @Test
    void countByLevelOmitsAbsentLevels() {
        Map<Level, Long> counts = LogLineParser.countByLevel(lines());
        assertEquals(Map.of(Level.INFO, 1L, Level.ERROR, 4L, Level.WARN, 1L, Level.DEBUG, 1L), counts);
        assertEquals(Map.of(), LogLineParser.countByLevel(List.of()));
        assertFalse(LogLineParser.countByLevel(List.of(lines().get(0))).containsKey(Level.ERROR));
    }

    @Test
    void topServicesRanksByErrorCountThenName() {
        // db=2, api=1, auth=1 -> ties broken alphabetically
        assertEquals(List.of("db", "api", "auth"), LogLineParser.topServicesByErrors(lines(), 3));
        assertEquals(List.of("db", "api"), LogLineParser.topServicesByErrors(lines(), 2));
        assertEquals(List.of("db"), LogLineParser.topServicesByErrors(lines(), 1));
    }

    @Test
    void topServicesIgnoresNonErrorLinesAndShortLists() {
        assertEquals(List.of(), LogLineParser.topServicesByErrors(lines(), 0));
        assertEquals(List.of("db", "api", "auth"), LogLineParser.topServicesByErrors(lines(), 10));
        List<LogLine> noErrors = lines().stream().filter(l -> l.level() != Level.ERROR).toList();
        assertEquals(List.of(), LogLineParser.topServicesByErrors(noErrors, 5));
    }

    @Test
    void earliestAndLatestUseTimestampsNotInputOrder() {
        assertEquals(Optional.of(Instant.parse("2026-11-16T09:59:59Z")), LogLineParser.earliest(lines()));
        assertEquals(Optional.of(Instant.parse("2026-11-16T10:00:05Z")), LogLineParser.latest(lines()));
    }

    @Test
    void earliestAndLatestAreEmptyForNoLines() {
        assertEquals(Optional.empty(), LogLineParser.earliest(List.of()));
        assertEquals(Optional.empty(), LogLineParser.latest(List.of()));
    }
}
