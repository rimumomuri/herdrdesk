import XCTest
@testable import DeskCore

final class ReplyTextTests: XCTestCase {
    func testOneLineTextWithTypedEscapesGetsRealLineBreaks() {
        XCTAssertEqual(ReplyText.lineBreaks("질문인가요?\\n\\n시트의 답"), "질문인가요?\n\n시트의 답")
    }
    func testTextThatAlreadyHasLineBreaksIsLeftAlone() {
        let code = "예:\n`printf \"a\\n\"`"
        XCTAssertEqual(ReplyText.lineBreaks(code), code)
    }
    func testSummaryTurnsTypedEscapesIntoSpaces() {
        XCTAssertEqual(ReplyText.summary("있나요?\\n\\n시트의"), "있나요? 시트의")
    }
}
