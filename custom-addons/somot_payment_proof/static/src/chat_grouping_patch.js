/** @odoo-module **/
import { Message } from "@mail/core/common/message";
import { patch } from "@web/core/utils/patch";
import { groupPosition } from "./chat_grouping";
Message.props=[...Message.props,"smGroupedNext?"];
patch(Message.prototype,{
 get isIgChat(){return this.props.thread?.model==="discuss.channel"&&!this.env.inChatter&&!this.props.asCard;},
 get isAlignedRight(){return this.isIgChat?Boolean(this.message.isSelfAuthored):super.isAlignedRight;},
 get attClass(){
  const original=super.attClass;if(!this.isIgChat)return original;
  const position=groupPosition(Boolean(this.props.squashed),Boolean(this.props.smGroupedNext));
  return {...original,"sm-ig-group":true,[`sm-ig-${position}`]:true,"sm-ig-right":this.isAlignedRight};
 },
 get shouldDisplayAuthorName(){return this.isIgChat?true:super.shouldDisplayAuthorName;},
});
