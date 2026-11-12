// The TRACKER tab of the game menu (owner, 13 Nov 2026): an empty panel added after Help by AAOScore.EnsureTrackerTab.
// Everything it shows is drawn by the Score panel (AAOScore.DrawTrackerTab: the shared fonts, frames and scale live
// there); this class only passes the draw, the clicks, the wheel and the search box's text on.
class AAOTrackerTab extends AAGamePanel;

var AAOScore Score;
var GUIEditBox Search;

function InitComponent(GUIController MyController, GUIComponent MyOwner)
{
 Super.InitComponent(MyController, MyOwner);
 OnDraw = InternalOnDraw;
 OnClick = InternalOnClick;
 OnKeyEvent = InternalOnKeyEvent;
 Search = GUIEditBox(AddComponent("XInterface.GUIEditBox"));
 if (Search != None)
 {
  Search.MaxWidth = 20;
  Search.OnChange = SearchChanged;
  Search.WinLeft = 0.3; Search.WinTop = 0.1; Search.WinWidth = 0.2; Search.WinHeight = 0.04;
  Search.bVisible = false;
 }
}
function bool InternalOnDraw(Canvas C)
{
 // false: the engine goes on to draw this panel's own parts (the search box) over what the Score panel drew
 if (Score != None) Score.DrawTrackerTab(C, self);
 return false;
}
function bool InternalOnClick(GUIComponent Sender)
{
 if (Score == None) return false;
 return Score.TrackerClick();
}
function bool InternalOnKeyEvent(out byte Key, out byte State, float Delta)
{
 if (Score == None) return false;
 return Score.TrackerKey(Key, State);
}
function SearchChanged(GUIComponent Sender)
{
 if (Score != None && Search != None) Score.TrackerSearch(Search.TextStr);
}

defaultproperties
{
 bAcceptsInput=True
 WinWidth=1.0
 WinHeight=1.0
}
