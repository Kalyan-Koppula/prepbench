package dev.prepbench.bookmarks;

import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

/** Full context, real H2 + Flyway + security: register → login → create → list, and user isolation. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.MOCK)
@AutoConfigureMockMvc
@ActiveProfiles("test")
class EndToEndTest {

  @Autowired MockMvc mvc;
  @Autowired ObjectMapper json;

  private String registerAndLogin(String email) throws Exception {
    String credentials = "{\"email\":\"" + email + "\",\"password\":\"correct-horse\"}";
    mvc.perform(post("/auth/register").contentType(MediaType.APPLICATION_JSON).content(credentials))
        .andExpect(status().isCreated())
        .andExpect(jsonPath("$.email").value(email));
    MvcResult login =
        mvc.perform(post("/auth/login").contentType(MediaType.APPLICATION_JSON).content(credentials))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.token").isString())
            .andReturn();
    return "Bearer " + json.readTree(login.getResponse().getContentAsString()).get("token").asText();
  }

  @Test
  void healthIsPublic_andApiIsNot() throws Exception {
    mvc.perform(get("/actuator/health")).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("UP"));
    mvc.perform(get("/api/bookmarks")).andExpect(status().isUnauthorized());
  }

  @Test
  void registerLoginCreateList_withTagFilter_andPerUserIsolation() throws Exception {
    String ada = registerAndLogin("ada@example.com");
    String bob = registerAndLogin("bob@example.com");

    mvc.perform(
            post("/api/bookmarks")
                .header("Authorization", ada)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"url\":\"https://spring.io\",\"title\":\"Spring\",\"tags\":[\"Java\",\"spring\"]}"))
        .andExpect(status().isCreated())
        .andExpect(jsonPath("$.tags[0]").value("java"));
    mvc.perform(
            post("/api/bookmarks")
                .header("Authorization", ada)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"url\":\"https://nodejs.org\",\"title\":\"Node\",\"tags\":[\"js\"]}"))
        .andExpect(status().isCreated());

    mvc.perform(get("/api/bookmarks").header("Authorization", ada))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.items", hasSize(2)))
        .andExpect(jsonPath("$.items[0].title").value("Node")); // newest first
    mvc.perform(get("/api/bookmarks").param("tag", "java").header("Authorization", ada))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.items", hasSize(1)))
        .andExpect(jsonPath("$.items[0].title").value("Spring"));
    mvc.perform(get("/api/bookmarks").header("Authorization", bob))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.items", hasSize(0)));
  }

  @Test
  void duplicateRegistration_is409_andWrongPassword_is401() throws Exception {
    registerAndLogin("cy@example.com");

    mvc.perform(
            post("/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"cy@example.com\",\"password\":\"another-pass\"}"))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.title").value("Conflict"));
    mvc.perform(
            post("/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"cy@example.com\",\"password\":\"wrong-password\"}"))
        .andExpect(status().isUnauthorized())
        .andExpect(jsonPath("$.detail").value("Invalid email or password"));
  }
}
