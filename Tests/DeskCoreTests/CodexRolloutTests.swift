import XCTest
@testable import DeskCore

final class CodexRolloutTests: XCTestCase {
    private let id = "01a1e3bf-5d95-75d0-84b0-a01d1703d745"
    private func url(_ name: String) -> URL { URL(fileURLWithPath: "/Users/me/.codex/sessions/2026/11/16/" + name) }

    func testTheResumedThreadIsTakenFromTheCodexArguments() {
        let json: [String: Any] = ["address": "t1", "foreground": ["argv": ["node", "/x/codex", "--no-daemon", "resume", id, "기존 대화 복구입니다."]]]
        XCTAssertEqual(Term(json: json)?.codexThread, id)
        XCTAssertNil(Term(json: ["address": "t1", "foreground": ["argv": ["node", "/x/codex", "resume", "not-an-id"]]])?.codexThread)
        XCTAssertNil(Term(json: ["address": "t1", "foreground": ["argv": ["node", "/x/codex"]]])?.codexThread)
    }

    func testWithSeveralOpenRolloutsTheResumedThreadsFileIsChosen() {
        let own = url("rollout-2026-11-16T18-45-31-\(id).jsonl")
        let other = url("rollout-2026-11-27T00-10-46-01a21868-bb0f-7f80-aec6-13a25b0f2787.jsonl")
        XCTAssertEqual(CodexRollout.pick([other, own], thread: id), own)
        XCTAssertEqual(CodexRollout.pick([own], thread: nil), own)
        XCTAssertNil(CodexRollout.pick([other, own], thread: nil), "without the thread id two files stay ambiguous")
        XCTAssertEqual(CodexRollout.pick([other], thread: id), other, "after /resume or /new the one open file is the current conversation")
        XCTAssertNil(CodexRollout.pick([other, url("rollout-x-01a22302-e541-7050-85d9-bb6e995d592b.jsonl")], thread: id))
    }

    private func rollout(_ lines: [String]) throws -> URL {
        let file = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString + ".jsonl")
        try (lines.joined(separator: "\n") + "\n").write(to: file, atomically: true, encoding: .utf8)
        return file
    }
    private func event(_ type: String, _ turn: String, _ at: String) -> String {
        #"{"timestamp":"\#(at)","type":"event_msg","payload":{"type":"\#(type)","turn_id":"\#(turn)"}}"#
    }
    private let chatter = #"{"timestamp":"2026-12-02T00:00:00Z","type":"response_item","payload":{"type":"message"}}"#

    func testABindingStartsFromTheFilesLatestTurnState() throws {
        let ended = try rollout([event("task_started", "A", "2026-12-01T23:00:00Z"), event("task_complete", "A", "2026-12-01T23:05:00Z"),
                                 event("task_started", "B", "2026-12-01T23:38:14Z"), chatter, chatter,
                                 event("task_complete", "B", "2026-12-02T00:11:04Z"), chatter])
        XCTAssertEqual(CodexRollout.latestTurn(ended).map { [$0.id, $0.state, $0.at] },
                       [["B", "working", "2026-12-01T23:38:14Z"], ["B", "done", "2026-12-02T00:11:04Z"]])
        let running = try rollout([event("task_started", "A", "2026-12-01T23:00:00Z"), chatter])
        XCTAssertEqual(CodexRollout.latestTurn(running).map(\.state), ["working"])
    }

    func testAFinishWhoseStartIsNotInTheReadWindowIsNotTrusted() throws {
        let file = try rollout([event("task_started", "A", "2026-12-01T23:00:00Z"), String(repeating: "x", count: 4096), event("task_complete", "A", "2026-12-01T23:05:00Z")])
        XCTAssertEqual(CodexRollout.latestTurn(file, maxBytes: 1024).count, 0)
        XCTAssertEqual(CodexRollout.latestTurn(try rollout([chatter])).count, 0)
    }
}
