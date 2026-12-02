// GPL-3.0-or-later. Native Forge regression; not loaded by the application.
import com.google.gson.JsonParser;
import forge.GuiDesktop;
import forge.gui.GuiBase;
import forge.model.FModel;
import forge.game.zone.ZoneType;
import java.util.List;
import java.util.Map;

public final class ForgeFinishedSnapshotTest {
 static void check(boolean ok,String message){if(!ok)throw new AssertionError(message);}
 public static void main(String[] args){
  GuiBase.setInterface(new GuiDesktop());FModel.initialize(null,null);
  BatusForge.commanderMode=true;
  CommanderDecks.init(JsonParser.parseString("""
   [{"name":"Human fixture","playerName":"Human","commanders":[{"name":"Isamaru, Hound of Konda"}],"main":[{"name":"Plains","count":99}]},
    {"name":"AI fixture","ai":{"difficulty":"easy"},"commanders":[{"name":"Emmara, Soul of the Accord"}],"main":[{"name":"Forest","count":99}]}]
   """).getAsJsonArray());
  CommanderDecks.keep(0);
  var human=BatusForge.player(0);var ai=BatusForge.player(1);
  var convoke=BatusForge.add(ai,"Siege Wurm",ZoneType.Hand);
  var publicCard=BatusForge.add(ai,"Grizzly Bears",ZoneType.Battlefield);
  BatusForge.add(ai,"Llanowar Elves",ZoneType.Battlefield);
  BatusForge.add(ai,"Forest",ZoneType.Battlefield);
  BatusForge.game.getAction().checkStaticAbilities(false);BatusForge.game.copyLastState();
  check("playing".equals(BatusForge.state().get("stage")),"Expected a live Commander game");
  human.setLife(0,null);
  BatusForge.settle();
  check(BatusForge.game.isGameOver(),"Native state-based actions must end the game at zero life");
  var snapshot=BatusForge.state();
  check("finished".equals(snapshot.get("stage")),"Natural defeat must publish a final state");
  check(List.of(1).equals(snapshot.get("winners")),"The AI remains winning seat 1");
  check(snapshot.equals(BatusForge.state()),"Repeated reads of the end state must be stable");
  var expected=List.of(BatusForge.id(convoke),BatusForge.id(publicCard));
  int displayed=0;
  for(var card:(List<?>)snapshot.get("cards")){
   var representation=(Map<?,?>)card;
   if(expected.contains(representation.get("id"))){
    displayed++;
    check(!representation.containsKey("abilities")&&!Boolean.TRUE.equals(representation.get("playable")),"Finished snapshot must not advertise actions");
   }
  }
  check(displayed==expected.size(),"Producing the result must not remove cards from the native snapshot");
  System.out.println("PASS natural lethal with an AI convoke spell: finished snapshot, winner, no action previews");
 }
}
