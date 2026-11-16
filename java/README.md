# PrepBench Java exercises

JUnit-graded exercises for the Java track at PrepBench. Each exercise is a class with TODOs under `src/main/java/prepbench/weekN/`, tested by a class of the same name in `src/test/java/prepbench/weekN/`. Make the tests pass.

```bash
cd java
mvn test -Dtest='prepbench.week1.**'        # grade one week
mvn test -Dtest=LruCacheTest                # grade one exercise
```

Stuck? Reference solutions live in `solutions/prepbench/weekN/`, same package and file name. `scripts/check-solutions.sh` proves every starter fails and every solution passes.

Needs JDK 21 and Maven 3.9+. On macOS with Homebrew: `brew install openjdk@21 maven` and `export JAVA_HOME=/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home`. The capstone Spring Boot service is in `capstone/`.
