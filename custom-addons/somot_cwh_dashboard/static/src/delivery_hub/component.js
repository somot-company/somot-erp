/** @odoo-module **/
import { Component, useEffect, useRef } from "@odoo/owl";
import { mountDeliveryHub } from "./engine";
export class DeliveryHub extends Component {
 static template="somot_cwh_dashboard.DeliveryHub";
 static props=["data","onOpenBranch","onOpenWarehouse"];
 setup(){const host=useRef("delivery-hub");useEffect(()=>mountDeliveryHub(host.el,{data:this.props.data,onOpenBranch:this.props.onOpenBranch,onOpenWarehouse:this.props.onOpenWarehouse}),()=>[this.props.data]);}
}
