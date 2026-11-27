// Halo Drift backend: serves ./public and stores a top-10 leaderboard.
// GET /api/scores -> [{"name":"Pilot","score":420}, ...]
// POST /api/scores -> body {"name":"Pilot","score":420}
#include <httplib.h>
#include <algorithm>
#include <cstdlib>
#include <fstream>
#include <mutex>
#include <sstream>
#include <string>
#include <vector>
struct Entry {
std::string name;
long score;
};
static const char* SCORE_FILE = "scores.txt";
static const size_t MAX_ENTRIES = 10;
static std::vector<Entry> g_scores;
static std::mutex g_mutex;
// Keep names simple: letters, digits, space, underscore, dash (max 16 chars).
static std::string sanitizeName(const std::string& in) {
std::string out;
for (char c : in) {
if (std::isalnum(static_cast<unsigned char>(c)) || c == ' ' || c == '_' || c == '-') {
out += c;
if (out.size() >= 16) break;
}
}
return out.empty() ? "Pilot" : out;
}
// Minimal JSON field readers (enough for our two-field body).
static std::string readString(const std::string& body, const std::string& key) {
size_t k = body.find("\"" + key + "\"");
if (k == std::string::npos) return "";
size_t colon = body.find(':', k);
if (colon == std::string::npos) return "";
size_t q1 = body.find('"', colon);
if (q1 == std::string::npos) return "";
size_t q2 = body.find('"', q1 + 1);
if (q2 == std::string::npos) return "";
return body.substr(q1 + 1, q2 - q1 - 1);
}
static bool readNumber(const std::string& body, const std::string& key, long& out) {
size_t k = body.find("\"" + key + "\"");
if (k == std::string::npos) return false;
size_t colon = body.find(':', k);
if (colon == std::string::npos) return false;
char* end = nullptr;
const char* start = body.c_str() + colon + 1;
long v = std::strtol(start, &end, 10);
if (end == start) return false;
out = v;
return true;
}
static void sortAndTrim() {
std::stable_sort(g_scores.begin(), g_scores.end(),
[](const Entry& a, const Entry& b) { return a.score > b.score; });
if (g_scores.size() > MAX_ENTRIES) g_scores.resize(MAX_ENTRIES);
}
static void loadScores() {
std::ifstream in(SCORE_FILE);
std::string line;

Halo Drift Page 10
while (std::getline(in, line)) {
size_t tab = line.find('\t');
if (tab == std::string::npos) continue;
long s = std::strtol(line.substr(0, tab).c_str(), nullptr, 10);
g_scores.push_back({sanitizeName(line.substr(tab + 1)), s});
}
sortAndTrim();
}
static void saveScores() {
std::ofstream out(SCORE_FILE, std::ios::trunc);
for (const auto& e : g_scores) out << e.score << '\t' << e.name << '\n';
}
static std::string toJson() {
std::ostringstream os;
os << '[';
for (size_t i = 0; i < g_scores.size(); ++i) {
if (i) os << ',';
// names are sanitized, so no JSON escaping is needed
os << "{\"name\":\"" << g_scores[i].name << "\",\"score\":" << g_scores[i].score << '}';
}
os << ']';
return os.str();
}
int main() {
loadScores();
httplib::Server svr;
// Serve the frontend
if (!svr.set_mount_point("/", "./public")) {
std::fprintf(stderr, "Could not find ./public - run the server from the project root.\n");
return 1;
}
svr.Get("/api/scores", [](const httplib::Request&, httplib::Response& res) {
std::lock_guard<std::mutex> lock(g_mutex);
res.set_content(toJson(), "application/json");
});
svr.Post("/api/scores", [](const httplib::Request& req, httplib::Response& res) {
long score = 0;
if (!readNumber(req.body, "score", score) || score < 0 || score > 1000000) {
res.status = 400;
res.set_content("{\"error\":\"invalid score\"}", "application/json");
return;
}
std::string name = sanitizeName(readString(req.body, "name"));
std::lock_guard<std::mutex> lock(g_mutex);
g_scores.push_back({name, score});
sortAndTrim();
saveScores();
res.set_content(toJson(), "application/json");
});
std::printf("Halo Drift running at http://localhost:8080\n");
svr.listen("0.0.0.0", 8080);
return 0;
}
