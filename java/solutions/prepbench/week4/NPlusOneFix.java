package prepbench.week4;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.util.List;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Fix an N+1 query. {@link ReportService#roster()} lists every employee as {@code "name (department)"}.
 * {@link Employee#department} is lazy, so {@code findAll()} issues one SELECT for the employees and then one
 * more per distinct department as the loop touches it: with 3 departments that is 4 statements, and the test
 * (which reads Hibernate's statement counter) requires at most 2.
 *
 * <p>Build: add a repository method that fetches employees with their department in one query ({@code @Query
 * ... join fetch} or {@code @EntityGraph(attributePaths = "department")}), use it from the service, and mark
 * {@code roster()} {@code @Transactional(readOnly = true)} so the lazy associations are resolved inside one
 * session and Hibernate skips dirty checking. Do not switch the association to EAGER: that just moves the
 * N+1 to every other query that loads employees.
 *
 * <p>Interview angle: how you detect N+1 (statistics, SQL logging, p6spy), fetch join vs entity graph vs batch
 * size, why {@code open-in-view} hides the problem, and what {@code readOnly} buys you.
 */
public final class NPlusOneFix {

  private NPlusOneFix() {}

  @Entity(name = "Department")
  @Table(name = "departments")
  public static class Department {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 60)
    private String name;

    protected Department() {}

    public Department(String name) {
      this.name = name;
    }

    public Long getId() {
      return id;
    }

    public String getName() {
      return name;
    }
  }

  @Entity(name = "Employee") // nested class: explicit name so JPQL can say 'from Employee'
  @Table(name = "employees")
  public static class Employee {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 60)
    private String name;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "department_id", nullable = false)
    private Department department;

    protected Employee() {}

    public Employee(String name, Department department) {
      this.name = name;
      this.department = department;
    }

    public Long getId() {
      return id;
    }

    public String getName() {
      return name;
    }

    public Department getDepartment() {
      return department;
    }
  }

  public interface EmployeeRepository extends JpaRepository<Employee, Long> {

    /** One SQL statement: employees joined to departments. */
    @Query("select e from Employee e join fetch e.department order by e.name")
    List<Employee> findAllWithDepartment();

    /** Same effect declared as an entity graph on a derived query. */
    @EntityGraph(attributePaths = "department")
    List<Employee> findAllByOrderByName();
  }

  @Service
  public static class ReportService {
    private final EmployeeRepository employees;

    public ReportService(EmployeeRepository employees) {
      this.employees = employees;
    }

    /** Every employee as {@code "name (department)"}, sorted by employee name. */
    @Transactional(readOnly = true)
    public List<String> roster() {
      return employees.findAllWithDepartment().stream()
          .map(e -> e.getName() + " (" + e.getDepartment().getName() + ")")
          .toList();
    }
  }
}
