package il.stopwise.car

import org.json.JSONArray
import org.json.JSONObject

/** Turns the web app's saved plan (localStorage `stopwise.activePlan`, see src/core/store.ts) into the v1 trip JSON, so sites without the hand-off code (older deploys) still reach the car. */
object PlanImport {
    /** True when the site says there is no trip any more: plan removed (blank) or saved with driving off. Unparsable input is not an end. */
    fun ended(planJson: String): Boolean = planJson.isBlank() || try { !JSONObject(planJson).optBoolean("driving") } catch (e: Exception) { false }

    /** Null unless Start driving was pressed (`driving`) and the plan is usable. Same shape as carPayload in src/core/car.ts. */
    fun tripJson(planJson: String): String? = try {
        val p = JSONObject(planJson)
        if (!p.optBoolean("driving")) null else {
            val s = p.getJSONArray("stops")
            val times = p.getJSONArray("times")
            val stops = JSONArray()
            for (i in 0 until s.length()) {
                val o = s.getJSONObject(i)
                stops.put(JSONObject().put("id", o.optString("id", o.getString("name"))).put("name", o.getString("name"))
                    .put("address", o.optString("address")).put("phone", o.optString("phone"))
                    .put("lat", o.getDouble("lat")).put("lon", o.getDouble("lon"))
                    .put("eta", if (i == 0) p.getLong("leave") else times.getLong(i - 1)))
            }
            JSONObject().put("v", 1).put("nav", p.optString("navApp", "waze")).put("fromHere", p.optBoolean("fromHere")).put("stops", stops).toString()
        }
    } catch (e: Exception) { null }

    /** Runs in every page at document start: reports the saved plan now and whenever the site writes it. Older sites do not save a stop's address in the plan, so it is filled in from the saved places (stopwise.places) by id. */
    const val HOOK = """(function(){if(window.__swHook)return;window.__swHook=1;var K='stopwise.activePlan',o=Storage.prototype.setItem,r=Storage.prototype.removeItem,send=function(v){if(window.StopwiseCar&&StopwiseCar.plan){try{v=v||'';try{var p=JSON.parse(v),pl=JSON.parse(localStorage.getItem('stopwise.places')||'[]');p.stops.forEach(function(s){if(!s.address){var m=pl.filter(function(x){return x.id===s.id})[0];if(m)s.address=m.address}});v=JSON.stringify(p)}catch(e){}StopwiseCar.plan(v)}catch(e){}}};send(localStorage.getItem(K));
Storage.prototype.setItem=function(k,v){o.apply(this,arguments);if(k===K)send(v);};
Storage.prototype.removeItem=function(k){r.apply(this,arguments);if(k===K)send('');};})();"""
}
